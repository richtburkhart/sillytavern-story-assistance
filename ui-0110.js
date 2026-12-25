/*
 * Story Assistant/Suggested Responses — read-only, ephemeral side panels.
 * Upstream Choices! reviewed; no upstream chat-save, auto-generation or send
 * paths are used. This module uses native 1.20.1 actions and a shared retriever.
 */
import { captureContext, isCurrent, buildMessages, requestAux, validateCitations, assistanceErrorText } from './retrieval-0110.js';

const ASSISTANT = 'zer0-story-assist:assistant';
const SUGGESTIONS = 'zer0-story-assist:suggestions';
const SUGGEST_QUERY = 'Suggest four concise, distinct next replies or actions for the player.';
const MAX_HISTORY = 8;
const PROFILE_KEY = 'threadAnalysisProfile';
export const AUX_MODELS = Object.freeze([
    Object.freeze({id:'z-ai/glm-5.4', label:'GLM-5.4'}),
    Object.freeze({id:'deepseek/deepseek-v4.1-flash-1017', label:'DeepSeek V4.1 Flash'}),
]);
const defaultModel = AUX_MODELS[0].id;
const modelLabel = id => AUX_MODELS.find(model=>model.id===id)?.label??'Auxiliary model';
// Hosted candidate is intentionally limited to explicitly disposable QA cards.
// Switch to false only after disposable hosted acceptance and user authorization.
export const QA_ONLY = false;

export function resolveAuxProfile(ctx) {
    if (!ctx?.chatId || Boolean(ctx.groupId) || !Array.isArray(ctx.chat) || !ctx.chat.length) return null;
    const card=ctx.characters?.[ctx.characterId];
    const avatar = card?.avatar;
    if (QA_ONLY && !/\bQA\b.*\bdisposable\b|\bdisposable\b.*\bQA\b/i.test(String(avatar??'')+' '+String(card?.name??''))) return null;
    const scopes = ctx.extensionSettings?.stLabVnStage?.scopes;
    if (!avatar || !Array.isArray(scopes)) return null;
    const exact = scopes.filter(s => s?.chat === ctx.chatId && s.narratorAvatar === avatar && s.serverStoryState === true);
    if (exact.length !== 1 || typeof exact[0][PROFILE_KEY] !== 'string') return null;
    const id = exact[0][PROFILE_KEY];
    const profile = ctx.extensionSettings?.connectionManager?.profiles?.find(p => p.id === id);
    // Explicitly fail closed rather than falling back to the active Narrator.
    // Profile/API subscription validation also occurs in the shared request helper.
    return profile?.id === id ? {id, model: profile.model ?? '', name: profile.name ?? ''} : null;
}

export function parseSuggestions(value) {
    // Strict structured output avoids interpreting explanatory prose as a choice.
    if (typeof value !== 'string') return null;
    let s = value.trim();
    const fence = s.match(/^\x60\x60\x60(?:json)?[ \t]*\r?\n([\s\S]+?)\r?\n\x60\x60\x60$/i);
    if (fence) s = fence[1];
    let list;
    try { list = JSON.parse(s); } catch { return null; }
    if (!Array.isArray(list) || list.length !== 4 || list.some(x => typeof x !== 'string')) return null;
    list = list.map(x => x.trim());
    if (list.some(x => !x || x.length > 320 || /[\r\n\u0000-\u001f]/.test(x) || x.startsWith('/') || /\{\{/.test(x))) return null;
    const keys = list.map(x => x.normalize('NFKC').toLocaleLowerCase().replace(/[\p{P}\p{Z}\p{S}]/gu, ''));
    if (keys.some(x => !x) || new Set(keys).size !== 4) return null;
    return list;
}

const make = (doc, tag, text, cls) => {
    const el = doc.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (cls) el.className = cls;
    return el;
};
// Minimal presentational Markdown: only controlled DOM elements and textContent.
// Raw HTML, links, scripts, and model directives never become executable.
function inlineAnswer(doc,parent,text){
    const tokens=/\*\*([^*\n]+)\*\*|__([^_\n]+)__|\x60([^\x60\n]+)\x60|\*([^*\n]+)\*|_([^_\n]+)_/g;
    let at=0;
    for(const match of text.matchAll(tokens)){
        if(match.index>at)parent.append(make(doc,'span',text.slice(at,match.index)));
        const tag=match[1]!==undefined||match[2]!==undefined?'strong':match[3]!==undefined?'code':'em';
        parent.append(make(doc,tag,match[1]??match[2]??match[3]??match[4]??match[5]));
        at=match.index+match[0].length;
    }
    if(at<text.length)parent.append(make(doc,'span',text.slice(at)));
}
export function renderSafeAnswer(doc,container,text){
    const lines=String(text).split(/\r?\n/);
    let paragraph=[],list=null,listKind=null,code=null;
    const block=(tag,value)=>{const e=make(doc,tag);inlineAnswer(doc,e,value);container.append(e);return e;};
    const flush=()=>{if(paragraph.length){block('p',paragraph.join('\n'));paragraph=[];}};
    for(const line of lines){
        if(/^\s*\x60\x60\x60/.test(line)){
            flush();list=null;listKind=null;
            if(code!==null){container.append(make(doc,'pre',code.join('\n')));code=null;}else code=[];
            continue;
        }
        if(code!==null){code.push(line);continue;}
        const heading=line.match(/^\s{0,3}#{1,6}\s+(.+)$/);
        const bullet=line.match(/^\s*[-+*]\s+(.+)$/), numbered=line.match(/^\s*([0-9]{1,3})[.)]\s+(.+)$/);
        if(heading){flush();list=null;listKind=null;block('h4',heading[1]);continue;}
        if(bullet||numbered){
            flush();const kind=bullet?'ul':'ol';
            if(listKind!==kind){list=make(doc,kind);listKind=kind;if(numbered)list.setAttribute('start',numbered[1]);container.append(list);}
            const li=make(doc,'li');inlineAnswer(doc,li,bullet?bullet[1]:numbered[2]);list.append(li);continue;
        }
        list=null;listKind=null;
        if(!line.trim()){flush();continue;}
        if(/^\s*>\s+/.test(line)){flush();block('blockquote',line.replace(/^\s*>\s+/,''));continue;}
        paragraph.push(line);
    }
    flush();if(code!==null)container.append(make(doc,'pre',code.join('\n')));
}
const btn = (doc, label, cb, cls) => {
    const el = make(doc, 'button', label, cls || 'zsa-btn');
    el.type = 'button';
    el.addEventListener('click', cb);
    return el;
};

export function mountStoryAssist({
    getContext = () => globalThis.SillyTavern?.getContext?.(),
    document: doc = globalThis.document,
    window: win = globalThis.window,
    retrieve = captureContext,
    current = isCurrent,
    compose = buildMessages,
    send = requestAux,
    profileFor = resolveAuxProfile,
} = {}) {
    if (doc.getElementById('zer0-story-assist')) return null;
    let openingContext = getContext();
    if (!openingContext?.actions?.register || !doc.body) return null;
    const dialog = make(doc, 'dialog', undefined, 'zsa-dialog');
    dialog.id = 'zer0-story-assist';
    dialog.setAttribute('aria-labelledby', 'zer0-story-assist-title');
    dialog.setAttribute('aria-describedby', 'zer0-story-assist-help');
    const top = make(doc, 'header', undefined, 'zsa-head');
    const title = make(doc, 'h2', 'Story Assistant');
    title.id = 'zer0-story-assist-title';
    const closeButton = btn(doc, 'Close', () => close(), 'zsa-btn zsa-close');
    top.append(title, closeButton);
    const hint = make(doc, 'p', '', 'zsa-help');
    hint.id = 'zer0-story-assist-help';
    const modelRow = make(doc,'div',undefined,'zsa-model-row');
    const modelLabelEl=make(doc,'label','Model');
    const modelSelect=make(doc,'select',undefined,'zsa-model-select');
    modelSelect.id='zer0-story-assist-model';
    modelLabelEl.htmlFor=modelSelect.id;
    modelSelect.setAttribute('aria-label','Auxiliary model');
    for(const model of AUX_MODELS){const option=make(doc,'option',model.label);option.value=model.id;modelSelect.append(option);}
    modelRow.append(modelLabelEl,modelSelect);
    const status = make(doc, 'div', '', 'zsa-status');
    status.setAttribute('role','status');
    status.setAttribute('aria-live','polite');
    const scroll = make(doc,'div',undefined,'zsa-scroll');
    scroll.tabIndex = 0;
    scroll.setAttribute('role','region');
    scroll.setAttribute('aria-label','Assistant conversation or suggestions');
    const controls = make(doc,'section',undefined,'zsa-controls');
    const questionLabel=make(doc,'label','Ask about this playthrough');
    questionLabel.htmlFor = 'zer0-story-assist-question';
    const question = make(doc,'textarea',undefined,'zsa-question');
    question.id=questionLabel.htmlFor;
    question.rows=3;
    question.maxLength=2400;
    question.placeholder='Ask about continuity, a past scene, or what happens next…';
    const askActions = make(doc,'div',undefined,'zsa-actions');
    const askBtn=btn(doc,'Ask',()=>perform('assistant'));
    const clearBtn=btn(doc,'Clear conversation',()=>{history=[];assistantSnapshot=null;setStatus('Conversation cleared.');render();});
    const moreBtn=btn(doc,'Search further',()=>perform('assistant',true));
    moreBtn.hidden=true;
    askActions.append(askBtn, moreBtn, clearBtn);
    const cancelBtn=btn(doc,'Cancel request',()=>abort('Request cancelled.'));
    cancelBtn.hidden=true;
    const genBtn=btn(doc,'Generate suggestions',()=>perform('suggestions'));
    const draftBox=make(doc,'div',undefined,'zsa-draft');
    draftBox.hidden=true;
    const draftMsg=make(doc,'p','A draft is already in the composer. Replace it with this suggestion?');
    const replaceBtn=btn(doc,'Replace draft',()=>applyChoice(pendingChoice,true));
    const keepBtn=btn(doc,'Keep current draft',()=>{pendingChoice=null;draftBox.hidden=true;setStatus('Your draft was kept.');});
    draftBox.append(draftMsg,replaceBtn,keepBtn);
    controls.append(questionLabel,question,askActions,genBtn,draftBox,cancelBtn);
    dialog.append(top,modelRow,hint,status,scroll,controls);
    doc.body.append(dialog);

    let activeMode=null, busy=null, history=[], assistantSnapshot=null, suggestions=[], suggestionSnapshot=null, pendingChoice=null, returnFocus=null;
    // Each feature has its own ephemeral preference. Never change the active
    // narrator profile or write account/story/model settings.
    const selectedModels={assistant:defaultModel,suggestions:defaultModel};
    const setStatus=(value)=>status.textContent=value;
    const generating=(ctx)=>typeof ctx?.isGenerating==='function'?ctx.isGenerating():Boolean(ctx?.isGenerating);
    function available(){
        const ctx=getContext();
        const profile=profileFor(ctx);
        return {ctx,profile,ready:!!profile&&!generating(ctx)};
    }
    function setBusy(value){
        askBtn.disabled=value; moreBtn.disabled=value; clearBtn.disabled=value; genBtn.disabled=value;
        cancelBtn.hidden=!value; question.disabled=value;
        for(const button of scroll.querySelectorAll('button'))button.disabled=value;
        dialog.setAttribute('aria-busy',String(value));
    }
    function abort(message){
        if(busy){busy.controller.abort();busy=null;}
        setBusy(false);
        if(message)setStatus(message);
    }
    function reset(reason){
        abort();
        history=[];assistantSnapshot=null;suggestions=[];suggestionSnapshot=null;pendingChoice=null;
        question.value='';draftBox.hidden=true;
        if(dialog.open){setStatus(reason);render();}
    }
    function checkRevision(){
        const ctx=getContext();
        if((assistantSnapshot&&!current(assistantSnapshot,ctx))||(suggestionSnapshot&&!current(suggestionSnapshot,ctx))){
            reset('The story changed. Open a fresh question or regenerate suggestions.');
        }
    }
    function render(){
        // Plain text only: generated HTML or markdown never becomes live markup.
        scroll.replaceChildren();
        const isAsk=activeMode==='assistant';
        title.textContent=isAsk?'Story Assistant':'Suggested responses';
        modelSelect.value=selectedModels[activeMode]??defaultModel;
        hint.textContent=isAsk?'Read-only side conversation. Questions and answers stay out of your story. The side conversation resets when the accepted timeline changes.':'Four ideas for your next reply. Tapping one fills the composer; only you can send it.';
        question.hidden=!isAsk;questionLabel.hidden=!isAsk;askActions.hidden=!isAsk;genBtn.hidden=isAsk;moreBtn.hidden=!isAsk||!history.length;
        draftBox.hidden=!pendingChoice||isAsk;
        if(isAsk){
            if(!history.length)scroll.append(make(doc,'p','Ask about a past scene, character knowledge, continuity, or possible story directions.','zsa-empty'));
            for(const turn of history){
                const block=make(doc,'article',undefined,'zsa-turn');
                const who=make(doc,'h3',turn.role==='user'?'You':'Story Assistant · '+modelLabel(turn.model));
                const body=make(doc,'div',undefined,turn.role==='assistant'?'zsa-text zsa-answer':'zsa-text');
                if(turn.role==='assistant')renderSafeAnswer(doc,body,turn.content);else body.textContent=turn.content;
                block.append(who,body);
                if(turn.unverified?.length)block.append(make(doc,'p','Unverified citation IDs: '+turn.unverified.join(', ')+'.','zsa-citation-warning'));
                if(turn.sources?.length){
                    const evidence=make(doc,'details',undefined,'zsa-evidence');
                    evidence.append(make(doc,'summary','Context references ('+turn.sources.length+')'));
                    const ul=make(doc,'ul');
                    for(const source of turn.sources){const li=make(doc,'li');li.append(make(doc,'strong',String(source.id)+' · '+String(source.title||source.kind||'Source')),make(doc,'div',String(source.content||''),'zsa-text'));ul.append(li);}
                    evidence.append(ul);block.append(evidence);
                }
                scroll.append(block);
            }
        }else{
            genBtn.textContent=suggestions.length?'Regenerate suggestions':'Generate suggestions';
            if(!suggestions.length)scroll.append(make(doc,'p','Tap Generate suggestions when you want ideas. Nothing is generated automatically.','zsa-empty'));
            suggestions.forEach((choice,index)=>{
                const b=btn(doc,'',()=>applyChoice(choice,false),'zsa-choice');
                const number=make(doc,'span',String(index+1),'zsa-number');number.setAttribute('aria-hidden','true');
                b.append(number,make(doc,'span',choice,'zsa-choice-text'));b.setAttribute('aria-label','Use suggestion '+(index+1)+': '+choice);
                scroll.append(b);
            });
        }
        setBusy(!!busy);
        scroll.scrollTop=scroll.scrollHeight;
    }
    function fit(){
        const v=win.visualViewport;
        const h=Math.min(win.innerHeight, v?.height??win.innerHeight);
        dialog.style.setProperty('--zsa-vh', Math.max(220, Math.round(h))+'px');
    }
    function open(mode){
        const {ready,profile}=available();
        if(!ready)return; // Native action is disabled when unavailable.
        checkRevision();
        if(activeMode!==mode&&busy)abort();
        activeMode=mode;pendingChoice=null;
        setStatus('Ready · '+modelLabel(selectedModels[mode])+' · Separate connection.');
        render();fit();
        if(!dialog.open){
            returnFocus=doc.activeElement;
            dialog.showModal();
        }
        closeButton.focus({preventScroll:true});
    }
    function close(restore=true){
        abort();
        pendingChoice=null;
        draftBox.hidden=true;
        if(dialog.open)dialog.close();
        if(restore&&returnFocus?.isConnected)returnFocus.focus?.({preventScroll:true});
    }
    dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
    dialog.addEventListener('close',()=>{if(!dialog.open){abort();pendingChoice=null;draftBox.hidden=true;}});
    dialog.addEventListener('click',event=>{
        if(event.target!==dialog)return;
        const rect=dialog.getBoundingClientRect();
        if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)close();
    });
    modelSelect.addEventListener('change',()=>{
        const choice=modelSelect.value;
        if(!activeMode||!AUX_MODELS.some(model=>model.id===choice)){render();return;}
        if(selectedModels[activeMode]===choice)return;
        const wasBusy=!!busy;abort();
        selectedModels[activeMode]=choice;
        if(activeMode==='suggestions'){
            suggestions=[];suggestionSnapshot=null;pendingChoice=null;draftBox.hidden=true;
        }
        setStatus((wasBusy?'Previous request cancelled. ':'')+'Selected '+modelLabel(choice)+'. Your story model is unchanged.');
        render();
    });
    question.addEventListener('keydown',event=>{
        if(event.key==='Enter'&&(event.ctrlKey||event.metaKey)){event.preventDefault();if(!askBtn.disabled)perform('assistant');}
    });
    async function perform(mode,expand=false){
        if(busy||mode!==activeMode||!dialog.open)return;
        checkRevision();
        const {ctx,profile,ready}=available();
        if(!ready){setStatus('Finish the story generation or configure the separate auxiliary profile first.');return;}
        const q=mode==='assistant'?(question.value.trim()||(expand&&history.length?'Search further on my last question.':'')):SUGGEST_QUERY;
        if(!q){setStatus('Enter a question first.');question.focus();return;}
        // Pass only a bounded, ephemeral side-conversation history. No chat saves.
        // Retain prior citation IDs and source IDs as search anchors. Their actual
        // content is freshly loaded from the same accepted revision, never trusted
        // from an earlier answer or passed into another playthrough.
        const previous=mode==='assistant'?history.slice(-MAX_HISTORY).map(({role,content,sources})=>({role,content,sources:sources?.map(({id})=>({id}))})):[];
        const job={controller:new AbortController(),mode,profileId:profile.id,model:selectedModels[mode]};
        busy=job;pendingChoice=null;draftBox.hidden=true;setBusy(true);
        setStatus(modelLabel(job.model)+' · '+(mode==='assistant'?'Looking up the current timeline…':'Gathering context for four suggestions…'));
        let phase='lookup',snapshot=null;
        try{
            snapshot=await retrieve(ctx,{query:q,mode,history:previous});
            if(busy!==job||job.controller.signal.aborted||selectedModels[mode]!==job.model)return;
            if(!current(snapshot,getContext())||!available().ready||available().profile.id!==job.profileId||(snapshot.profileId&&snapshot.profileId!==job.profileId)){
                reset('The story or auxiliary connection changed. Try again.');return;
            }
            phase='assembly';const messages=compose(snapshot,{mode,query:q,history:previous});
            phase='request';const output=await send(messages,{maxTokens:mode==='assistant'?700:280,signal:job.controller.signal,profileId:job.profileId,model:job.model,ctx:getContext()});
            if(busy!==job||job.controller.signal.aborted||selectedModels[mode]!==job.model)return;
            if(!current(snapshot,getContext())||!available().ready||available().profile.id!==job.profileId){
                reset('The story or auxiliary connection changed. Results discarded.');return;
            }
            phase='display';const value=typeof output==='string'?output:output?.content;
            // QA-only ephemeral provider accounting. Not NanoGPT billing/allowance.
            if(QA_ONLY){
                const usage=output?.usage??{};
                const tokens=Object.fromEntries(['prompt_tokens','completion_tokens','total_tokens'].filter(k=>Number.isInteger(usage[k])&&usage[k]>=0).map(k=>[k,usage[k]]));
                dialog.setAttribute('data-aux-request-tokens',JSON.stringify(tokens));
                dialog.setAttribute('data-aux-request-model',job.model);
                dialog.setAttribute('data-aux-reported-model',typeof output?.reportedModel==='string'?output.reportedModel:'');
            }
            if(mode==='suggestions'){
                const choices=parseSuggestions(value);
                if(!choices){setStatus('Four valid, distinct suggestions were not returned. Tap Regenerate to retry; nothing was submitted.');return;}
                suggestions=choices;suggestionSnapshot=snapshot;
                setStatus('Choose a suggestion or regenerate for different ideas.');
            }else{
                if(typeof value!=='string'||!value.trim()){setStatus('No answer was returned. Try again.');return;}
                assistantSnapshot=snapshot;
                const unsupported=validateCitations(value,snapshot);
                history.push({role:'user',content:q},{role:'assistant',content:value.trim().slice(0,7000),model:job.model,unverified:unsupported,sources:(snapshot.sources??[]).map(({id,title,kind,content})=>({id,title,kind,content}))});
                history=history.slice(-MAX_HISTORY);
                question.value='';
                setStatus(unsupported.length?'Some citations could not be verified: '+unsupported.join(', ')+'. Review against context references.':'Answer ready. Review context references for the available evidence.');
            }
        }catch(error){
            if(busy===job&&!job.controller.signal.aborted){
                if(snapshot&&!current(snapshot,getContext()))reset('The accepted story changed during assistance. Wait for the reply or swipe to settle, then ask again.');
                else setStatus(assistanceErrorText(error,phase));
            }
        }finally{
            if(busy===job){busy=null;render();}
        }
    }
    function applyChoice(choice,replace){
        if(busy||typeof choice!=='string'||!suggestions.includes(choice)||!suggestionSnapshot)return;
        const {ctx,ready}=available();
        if(!ready||!current(suggestionSnapshot,ctx)){reset('The story changed. Generate new suggestions.');return;}
        const composer=doc.getElementById('send_textarea');
        if(!composer||composer.disabled||composer.readOnly){setStatus('The composer is unavailable. Return to the active story reply.');return;}
        if(composer.value.trim()&&!replace){
            pendingChoice=choice;draftBox.hidden=false;setStatus('Choose whether to replace your unsent draft.');replaceBtn.focus();return;
        }
        // Deliberately only enter text and fire an input event. No submit,
        // send click, slash command, chat message or extension prompt.
        composer.value=choice;
        composer.dispatchEvent(new win.Event('input',{bubbles:true}));
        close(false);composer.focus({preventScroll:true});
        composer.setSelectionRange?.(choice.length,choice.length);
    }
    const registrations=[
        openingContext.actions.register(ASSISTANT,{place:'wand',label:'Story Assistant',icon:'fa-comments',run:()=>open('assistant')}),
        openingContext.actions.register(SUGGESTIONS,{place:'input',label:'Suggested Responses',icon:'fa-lightbulb',run:()=>open('suggestions')}),
    ];
    function syncActions(){
        const {profile,ready}=available();
        for(const id of [ASSISTANT,SUGGESTIONS]){
            const selector='[data-action-id="'+id+'"]';
            for(const action of doc.querySelectorAll(selector)){
                action.hidden=!profile;
                action.setAttribute('aria-disabled',String(!ready));
                action.setAttribute('aria-label',id===ASSISTANT?'Story Assistant':'Suggested Responses');
                action.setAttribute('role','button');
                action.tabIndex=ready?0:-1;
            }
        }
    }
    // Native action markup is a div.interactable with event delegation; the
    // app's interactable keyboard path handles activation. No global command
    // registration or form interception is used here.
    const eventSource=openingContext.eventSource,eventTypes=openingContext.eventTypes??{};
    const listeners=[];
    const on=(name,handler)=>{
        const type=eventTypes[name];
        if(type&&eventSource?.on){eventSource.on(type,handler);listeners.push([type,handler]);}
    };
    for(const event of ['CHAT_CHANGED','MESSAGE_SWIPED','MESSAGE_EDITED','MESSAGE_DELETED','MESSAGE_UPDATED','MESSAGE_SWIPE_DELETED','USER_MESSAGE_RENDERED','CHARACTER_MESSAGE_RENDERED','GENERATION_STARTED']){
        on(event,()=>{
            if(event==='GENERATION_STARTED'||event==='CHAT_CHANGED'||event==='MESSAGE_SWIPED'){reset('The story changed. Start a fresh side conversation.');if(dialog.open)close();}
            else { if(busy)abort('The story changed while the request was running. Results discarded.');checkRevision(); }
            syncActions();
        });
    }
    for(const event of ['GENERATION_ENDED','GENERATION_STOPPED','APP_READY','CHAT_LOADED'])on(event,syncActions);
    const resize=()=>fit();
    win.visualViewport?.addEventListener('resize',resize);
    win.addEventListener('resize',resize);
    syncActions();
    return {open, close, destroy(){
        close(false); for(const [type,fn] of listeners)eventSource.removeListener?.(type,fn);
        for(const reg of registrations)reg?.unregister?.();win.visualViewport?.removeEventListener('resize',resize);win.removeEventListener('resize',resize);dialog.remove();
    }};
}
