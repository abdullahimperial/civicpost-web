'use strict';
/* Presentation only. The existing state, routing, lookup, draft and sharing
   functions remain the source of truth. No decisions are inferred here. */
const classicUI={location:locationPanel,contacts:contactsPanel,sidebar:renderSidebar};
const flow={view:'start',history:[],page:0,group:'main',district:0,search:'',returnView:'location-review',stateRef:state,previousEditor:editor,lookupStarted:false};
const startLookupCore=startLookup;
startLookup=function(bundledPreview){flow.lookupStarted=true;return startLookupCore(bundledPreview);};
const flowStages=['Your location','Your issue','The right offices','Your message'];
const flowBtn=(label,action,cls='secondary',attrs='')=>`<button class="button ${cls}" data-flow="${action}" ${attrs}>${label}</button>`;
const tile=(title,detail,action,symbol='message',attrs='')=>`<button class="choice-tile" data-flow="${action}" ${attrs}>${icon(symbol)}<span><b>${title}</b>${detail?`<small>${detail}</small>`:''}</span><span class="tile-arrow" aria-hidden="true">›</span></button>`;
function flowShell(title,intro,body,{next='',action='',skip='',skipAction='',back=true,footer='',cls=''}={}){
 return `<div class="flow-heading"><p class="section-kicker">${flowStages[step]} · ${step+1} of 4</p><h2 id="flow-title">${title}</h2>${intro?`<p class="flow-intro">${intro}</p>`:''}</div><div class="flow-content ${cls}" id="flow-content">${body}</div><div class="flow-actions">${back?flowBtn('← Back','back','text-button'): '<span></span>'}<div class="flow-forward">${skip?flowBtn(skip,skipAction,'text-button'):''}${next?flowBtn(next,action,''):''}${footer}</div></div>`;
}
function flowMove(view,{stage=step,remember=true}={}){
 if(remember)flow.history.push({view:flow.view,stage:step,page:flow.page,group:flow.group,district:flow.district,returnView:flow.returnView});
 if(flow.history.length>80)flow.history.shift();
 step=stage;flow.view=view;flow.page=0;flow.search='';render();$('#panel').focus({preventScroll:true});
}
function flowBack(){if(flow.view==='simple-report')policePlaces=[];if(simple.active&&simple.manual&&step===2&&flow.view==='recipients'){simple.manual=false;render();return;}const p=flow.history.pop();if(p){step=p.stage;Object.assign(flow,p);render();$('#panel').focus({preventScroll:true});}else if(step)go(step-1);else flowMove('start',{remember:false});}
go=function(n){
 if(n>0&&!locationValid()){toast(state.locationConfirmed===false?'Confirm the suggested city first.':'Choose your province or territory and community first.');return;}
 if(n>0&&step===0&&flowMunicipalityPending()&&flow.municipalitySkipped!==flowMunicipalityKey()){flowMove('municipality');return;}
 if(n>1&&(!state.issue||!state.levels.length)){toast('Choose an issue and at least one level of government.');return;}
 if(step===0&&n>0)persistLocation();
 if($('#dialog').open)$('#dialog').close();
 const view=n===0?(locationValid()?'location-review':'start'):n===1?'issues':n===2?(state.levels.includes('school')&&!state.schoolBoard?'board':'recipients'):(state.body?'edit':'message-start');
 if(n===2){flow.group='main';flow.returnView='recipients';}
 flowMove(view,{stage:n});
};
function flowPages(items,make,size=4){
 if(window.innerWidth<340&&window.innerHeight<620&&size>2)size=2;
 const pages=Math.max(1,Math.ceil(items.length/size));flow.page=Math.max(0,Math.min(flow.page,pages-1));
 return `<div class="choice-grid">${items.slice(flow.page*size,(flow.page+1)*size).map(make).join('')}</div>${pages>1?`<div class="flow-pagination">${flowBtn('‹ Previous','page-prev','secondary small',flow.page?'':'disabled')}<span aria-live="polite">${flow.page+1} / ${pages}</span>${flowBtn('More ›','page-next','secondary small',flow.page+1<pages?'':'disabled')}</div>`:''}`;
}
function flowLocationReview(){
 const municipality=E.municipalityFor(state),municipalLabel=municipality.name&&E.norm(municipality.name)!==E.norm(state.city)?`<small>Municipal services: ${esc(municipality.name)}</small>`:flowMunicipalityPending()?'<small>Municipal authority needs confirmation</small>':'';
 return flowShell('Your community.', 'Confirm the place your message is about.',`<div class="location-card">${icon('pin')}<div><strong>${esc(state.city)}</strong><span>${esc(D.provinces.find(p=>p.code===state.province)?.name||state.province)}</span>${municipalLabel}${state.postal?`<small>${esc(state.postal)}</small>`:''}</div>${flowBtn('Change','start','text-button')}</div>${municipality.choices.length?flowBtn('Review municipal authority','municipality','text-button'):''}<div class="choice-grid compact">${tile('Districts & school board','Review or add optional details','location-details','building')}${tile(rememberLocation?'Location remembered':'Remember this location','Only on this device','remember','lock',`aria-pressed="${rememberLocation}"`)}</div><p class="flow-hint">${state.ward||state.provRiding||state.fedRiding||state.schoolBoard?'District or board choices saved. Review them above.':'Ward, riding and school board are optional. Add them for more precise matches.'}</p>`,{next:simple.active&&simple.pending?'Find recipients →':'Choose issue →',action:'next-stage'});
}
function flowMunicipalityKey(){return state.province+'|'+E.norm(state.city);}
function flowMunicipalityPending(){return ['ambiguous','confirmation-needed'].includes(E.municipalityFor(state).status);}
function flowMunicipality(){
 const m=E.municipalityFor(state);
 return flowShell('Which municipal authority?',m.status==='ambiguous'?'This community name can refer to different municipal governments. Choose the one serving the address.':`Confirm the municipality serving ${esc(state.city)}.`,flowPages(m.choices,o=>tile(esc(o.name),state.municipality===o.name?'Your confirmed choice':'Confirm for this address','pick-municipality','building',`data-value="${esc(o.name)}"`),2)+`<p class="flow-hint">A community name does not establish a ward or electoral division. <a href="${esc(E.safeURL(m.source))}" target="_blank" rel="noopener noreferrer">Check the official source ↗</a></p>`,{skip:'Leave municipal authority unresolved',skipAction:'municipality-skip'});
}
function flowDistricts(){return ['municipal','provincial','federal'].filter(l=>lookup&&lookupGroups(l).length);}
function flowLookupDetails(){modal(`<h2>Postal lookup details</h2><p class="small" role="status">${esc(lookupError||lookupStatus)}</p>${lookup?lookupChoices():''}${lookupRecovery()}${button('Offline coverage','offline-coverage','secondary small')}`);}
function flowManualField(key,label,help,list){return flowShell(label,'Optional — leave it unresolved if you are unsure.',`${field(key,label,'Type or choose the exact name')}<datalist id="flow-field-options">${list.map(x=>`<option value="${esc(x)}">`).join('')}</datalist><p class="flow-hint">${help}</p>`,{next:'Keep this choice →',action:'field-done',skip:state[key]?'Clear choice':'Skip for now',skipAction:'field-skip'});}
locationPanel=function(){
 if(flow.view.startsWith('simple-'))return simpleScreen(flow.view);
 const v=flow.view,p=D.provinces.find(p=>p.code===state.province),city=E.cityFor(state);
 if(v==='municipality')return flowMunicipality();
 if(v==='start'&&simple.active&&simple.pending)return flowShell('Where is your community?',esc(simple.pending.title),
 `<div class="choice-stack">${window.CivicDeveloper?tile('Use my location','Check a nearby postal code with GPS','cp-gps','pin'):'<a class="choice-tile" href="https://civicpost.ca/?developer=1">'+icon('pin')+'<span><b>Find my postal code with GPS ↗</b><small>Use your browser, then enter the code here.</small></span></a>'}${tile('Use a postal code','Confirm your community and districts','postal','pin')}${tile('Choose manually','Select a province and enter any community','province','city')}${locationValid()?tile('Use '+esc(state.city),'Review your location','location-review','check'):''}</div><p class="flow-hint">Live matching shares location and issue filters with Cloudflare. <button class="text-button" data-flow="location-privacy">Location privacy</button></p>`);
 if(v==='start')return flowShell('Where is your community?','Your voice. Your email. Your privacy.',`<div class="choice-stack">${tile('Use a postal code','Find possible districts from the downloaded database','postal','pin')}${tile('Choose manually','Select a province and enter any community','province','city')}${tile('Suggest my city','Approximate internet location · no GPS','suggest','globe')}${locationValid()?tile('Use '+esc(state.city),'Continue with your current location','location-review','check'):''}</div><p class="flow-hint">No account. No AI drafting. You send from your inbox. Live office matching shares location and issue details with Cloudflare. <button class="text-button" data-legal="privacy">Privacy policy</button></p>`,{back:false});
 if(v==='province')return flowShell('Province or territory?','Choose where your community is.',flowPages(D.provinces,p=>tile(esc(p.name),'','pick-province','pin',`data-value="${p.code}"`)));
 if(v==='city')return flowShell('Which community?','Any Canadian city, town or community can be entered.',`${field('city','City, town or community','e.g. Edmonton')}<datalist id="cities">${E.municipalityNames(state.province).map(n=>`<option value="${esc(n)}">`).join('')}</datalist><p class="flow-hint">${esc(p?.name||'Choose a province first.')} ${flowBtn('Change province','province','text-button')}</p>`,{next:'Use this community →',action:'city-done'});
 if(v==='suggest')return flowShell('Suggest a starting city.','You will confirm the result before continuing.',`<div class="flow-explanation">${icon('globe')}<p>Uses your approximate internet location through <a href="https://www.bigdatacloud.com/privacy-and-cookie-policy" target="_blank" rel="noopener noreferrer">BigDataCloud</a>, which receives your IP address. No GPS, name or message is sent.</p><p>Mobile networks and VPNs can suggest a different city.</p></div><p class="flow-hint" role="status">${esc(locationStatus)}</p>`,{next:locationPending?'Finding…':'Suggest my city',action:'suggest-run',skip:'Choose manually',skipAction:'province'});
 if(v==='postal')return flowShell('Your postal code?','Get possible districts, then confirm your choices.',`${field('postal','Canadian postal code','A1A 1A1')}<p class="flow-hint">Choose manual entry to skip the online check. Postal lookup sends your code and exposes your IP address to <a href="https://represent.opennorth.ca/" target="_blank" rel="noopener noreferrer">Open North</a>. Your name and message stay here.</p><p class="lookup-status" id="postal-status" role="status">${esc(lookupError||lookupStatus)}</p><div class="inline-options">${flowBtn('Lookup details','lookup-details','text-button')}${button('Offline coverage','offline-coverage','text-button')}</div>`,{next:lookupPending?'Finding…':'Find districts →',action:'lookup-run',skip:'Choose manually',skipAction:'province'});
 if(v==='city-confirm')return flowShell(state.city?'Is this your community?':'Which community is this?','A postal code or internet location is a starting point.',`<div class="location-card">${icon('pin')}<div><strong>${esc(state.city||'Community not resolved')}</strong><span>${esc(p?.name||state.province)}</span><small>${esc(state.postal)}</small></div></div><p class="flow-hint">${lookup?'Postal codes can cross boundaries. Confirm each suggested district on its official page.':'The city is approximate. It does not identify your ward or school board.'}</p>${lookupResult?.offline?.coordinateReview?notes('This postal record has conflicting location data. District suggestions are withheld. Confirm your community and use the official ward and riding finders.','amber'):''}${lookup?flowBtn('Results, warnings & sources','lookup-details','secondary small'):''}<p class="lookup-status" role="status">${esc(lookupStatus||locationStatus)}</p>`,{next:state.city?'Yes, this is my community →':'Enter my community →',action:state.city?'confirm-city':'edit-city',skip:'Change',skipAction:'edit-city'});
 if(v==='district'){
  const levels=flowDistricts(),level=levels[flow.district];if(!level)return flowLocationReview();
  const groups=lookupGroups(level);return flowShell(level==='municipal'?'Which ward or district?':level==='provincial'?'Which provincial riding?':'Which federal riding?',`Possible matches · ${flow.district+1} of ${levels.length}. Choose only after checking.`,flowPages(groups,g=>tile(esc(g.first.district),g.reps.some(r=>state.liveChosen.includes(r.id))?'Your current choice':'Choose this district','pick-district','building',`data-value="${esc(g.first.id)}"`),3)+`<p class="flow-hint">Postal codes can cross boundaries. ${flowBtn('Official sources & warnings','lookup-details','text-button')}</p>`,{skip:'Leave unresolved',skipAction:'district-skip'});
 }
 if(v==='location-details')return flowShell('Make your matches more precise.','Every choice here is optional.',`<div class="choice-grid">${tile('Ward / district',esc(state.ward||'Not selected'),'ward','city')}${tile('Provincial riding',esc(state.provRiding||'Not selected'),'provRiding','building')}${tile('Federal riding',esc(state.fedRiding||'Not selected'),'fedRiding','globe')}${tile('School authority',esc(state.schoolBoard||'Choose your actual board'),'board','book')}</div><div class="inline-options">${flowBtn('Postal lookup','postal','text-button')}${flowBtn('Location privacy','location-privacy','text-button')}</div>`,{next:'Done →',action:'location-review',skip:'Skip optional details',skipAction:'location-review'});
 if(v==='ward')return flowManualField('ward','Municipal ward or district',city?`<a href="${esc(city.wardFinder)}" target="_blank" rel="noopener noreferrer">Find your ward on the official city website ↗</a>`:'Not every municipality has wards. A city alone cannot identify a riding.',city?.wards||[]);
 if(v==='provRiding'||v==='fedRiding')return flowManualField(v,v==='provRiding'?'Provincial / territorial riding':'Federal riding',`Choose an exact directory name to match its office. Wards and ridings are different areas. <a href="${esc(v==='provRiding'?p?.members:D.federalMembers)}" target="_blank" rel="noopener noreferrer">Official member finder ↗</a>`,E.ridings(state.province,v==='provRiding'?'provincial':'federal'));
 if(v==='board'||v==='board-manual')return flowBoard();
 return flowLocationReview();
};
function flowBoard(){
 if(flow.view==='board-manual')return flowShell('Enter your school authority.','Use its full official name.',`${field('schoolBoard','School board / authority','Official board or authority name')}<p class="flow-hint">A name outside the directory may have no matching contacts. You can still add its verified public email from Recipient options. Attendance eligibility is your choice.</p>`,{next:'Keep this board →',action:'board-done',skip:'Skip for now',skipAction:'board-done'});
 const boards=E.jurisdictions(state.province,'school').filter(x=>E.norm(x).includes(E.norm(flow.search)));
 return flowShell('Your school authority?','Choose your actual board, language and school system.',`<div class="field"><label for="board-search">Search the board’s name</label><input id="board-search" type="search" data-flow-search="board" value="${esc(flow.search)}" placeholder="Type part of the name" autocomplete="off"></div><div id="flow-search-results">${flowBoardResults(boards)}</div><p class="flow-hint">An office city is not an attendance area. Trustee wards differ from city wards.</p>`,{skip:state.schoolBoard?'Keep current board':'Skip for now',skipAction:'board-done',footer:state.schoolBoard?flowBtn('Clear board','board-clear','secondary small'):''});
}
function flowBoardResults(boards){return boards.length?flowPages(boards,b=>tile(esc(b),b===state.schoolBoard?'Current choice':'','pick-board','book',`data-value="${esc(b)}"`),window.innerWidth<=700?1:2):'<p>No matching authority. Try a broader name or leave it unresolved.</p>'+flowBtn('Board not listed? Enter its name','board-manual','text-button');}
issuePanel=function(){
 const issue=D.issues.find(i=>i.id===state.issue);
 if(flow.view==='issues')return flowShell('What would you like to raise?','Choose the closest topic.',flowPages(D.issues,i=>`<button class="choice-tile ${state.issue===i.id?'chosen':''}" data-issue="${i.id}" aria-pressed="${state.issue===i.id}">${icon(i.icon)}<span><b>${esc(i.name)}</b></span><span class="tile-arrow" aria-hidden="true">›</span></button>`,4));
 if(flow.view==='service')return flowShell('Which local service?','Different providers can handle these services.',`<div class="choice-grid">${[['garbage','Garbage & organics'],['recycling','Recycling / Blue Box'],['water','Water & sewer'],['','All / not sure']].map(([id,n])=>tile(n,'','pick-service','leaf',`data-value="${id}"`)).join('')}</div>`,{skip:'Skip refinement',skipAction:'service-skip'});
 return flowShell('Who should hear about it?','Suggested levels are selected. Adjust them if needed.',`<div class="level-choices">${Object.entries(levelNames).filter(([l])=>state.issue!=='banking'||issue.levels.includes(l)).map(([l,name])=>`<button class="level-choice ${state.levels.includes(l)?'chosen':''}" data-flow="toggle-level" data-value="${l}" aria-pressed="${state.levels.includes(l)}">${icon(state.levels.includes(l)?'check':'building')}<span>${name}</span></button>`).join('')}</div>${flowBtn('Responsibilities & guidance','issue-details','text-button')}`,{next:'Find offices →',action:'next-stage'});
};
function flowContactGroups(){const g=E.recipientGroups(state);return {...g,selected:E.selectedContacts(state)};}
function flowContactDetails(id){const c=E.contactsFor(state).find(c=>c.id===id)||E.selectedContacts(state).find(c=>c.id===id);if(c)modal(`<h2>Office details</h2>${contactCard(c)}`);}
function flowContactCard(c){
 const selected=state.selected.includes(c.id),label=c.kind==='shared'?'Shared draft · verify':c.kind==='custom'?'Added by you':c.email?(c.serviceProvider?'Service provider inbox':c.emailType==='office'||c.kind==='curated'?'Office / role inbox':'Published work email'):c.kind==='service-route'?'Official service channel':'Official finder';
 return `<article class="flow-contact ${selected?'selected':''}" data-office="${esc(c.id)}"><div class="office-label">${icon(c.email?'mail':'globe')}<span>${label}</span>${selected?'<span class="selected-mark">Added ✓</span>':''}</div><h3>${esc(c.role)}${c.district?' — '+esc(c.district):''}</h3><p class="office-place">${esc(c.jurisdiction||c.city||c.province||'Canada')}${c.name?' · '+esc(c.name):''}</p>${c.email?`<p class="contact-email">${esc(c.email)}</p>`:''}${c.phone?`<p class="published-phone">Published phone: ${esc(c.phone)}</p>`:''}${c.specialist?'<p class="specialist-note">Specific service only · check details</p>':''}<p class="office-purpose">${esc(c.servicePurpose||E.contactRelevance(c,state).reason)}</p><div class="office-tools">${flowBtn('Details & source','contact-details','text-button',`data-value="${esc(c.id)}"`)}${c.email?`<div class="mode-buttons" aria-label="Recipient type"><button data-flow="mode" data-value="to" data-id="${esc(c.id)}" aria-pressed="${state.recipientModes[c.id]!=='cc'}">To</button><button data-flow="mode" data-value="cc" data-id="${esc(c.id)}" aria-pressed="${state.recipientModes[c.id]==='cc'}">Cc</button></div>`:''}</div><div class="office-decisions">${c.email?flowBtn(selected?'Remove recipient':'Add recipient','add-recipient',selected?'secondary':'',`data-value="${esc(c.id)}"`):`<a class="button" href="${esc(E.safeURL(c.source))}" target="_blank" rel="noopener noreferrer">Open official page ↗</a>`}${flowBtn('Skip →','next-contact','secondary')}</div></article>`;
}
function bankingRecipients(count){
 const choices=E.bankingOffices(state).map(group=>{
  const selected=group.contacts.filter(c=>state.selected.includes(c.id)).length;
  const status=selected?selected+' selected':group.ridingKey&&!group.district?'Choose your riding':group.district||'Review office';
  return tile(esc(group.label),esc(status),'banking-office',selected?'check':'building',`data-value="${esc(group.key)}"`);
 });
 return flowShell('Choose your banking & finance recipients.','Choose any combination. Each office opens separately.',
  '<div class="choice-grid">'+choices.join('')+'</div>'+flowBtn('More recipient options','recipient-options','text-button'),
  {next:count?'Continue ('+count+') →':'Continue without email →',action:'recipients-done'});
}
function bankingOfficeDialog(key){
 const group=E.bankingOffices(state).find(g=>g.key===key);if(!group)return;
 const cards=group.contacts.map(contactCard).join('');
 let riding='';
 if(group.ridingKey){
  const options=E.ridings(state.province,group.level);
  riding=`<label class="field">Riding<select id="banking-riding"><option value="">Choose your riding</option>${options.map(d=>`<option value="${esc(d)}"${d===group.district?' selected':''}>${esc(d)}</option>`).join('')}</select></label>`+
   flowBtn('Use this riding','banking-riding','secondary small',`data-value="${esc(group.key)}"`);
 }
 const fallback=cards?'':`<p>${group.ridingKey&&!group.district?'Confirm your riding to find your member.':'A verified office email is unavailable for this choice.'}</p><a href="${esc(E.safeURL(group.source))}" target="_blank" rel="noopener noreferrer">Open official directory ↗</a>`;
 modal(`<h2>${esc(group.label)}</h2>${cards}${fallback}${riding}${flowBtn('Done','banking-done')}`);
}
function setBankingRiding(key){
 const group=E.bankingOffices(state).find(g=>g.key===key),district=$('#banking-riding')?.value;
 if(!group?.ridingKey||!district||!E.ridings(state.province,group.level).includes(district))return;
 if(group.district!==district){
  const oldIds=new Set(group.contacts.map(c=>c.id));
  state.selected=state.selected.filter(id=>!oldIds.has(id));
  state.directoryAdded=state.directoryAdded.filter(id=>!oldIds.has(id));
  state.liveChosen=state.liveChosen.filter(id=>!state.liveReps.some(r=>r.id===id&&r.level===group.level));
  state[group.ridingKey]=district;
 }
 $('#dialog').close();render();
}
contactsPanel=function(){
 if(flow.view==='board'||flow.view==='board-manual')return flowBoard();
 if(flow.view==='municipality')return flowMunicipality();
 if(state.levels.includes('municipal')&&flowMunicipalityPending()&&flow.municipalitySkipped!==flowMunicipalityKey())return flowMunicipality();
 const count=E.selectedContacts(state).length,coverage=E.coverageFor(state),groups=flowContactGroups();
 if(simple.active&&simple.pending&&flow.view==='recipients'&&flow.group==='main')return simpleContacts(groups);
 if(flow.view==='recipients-done')return flowShell(count?'Your recipients are ready.':'You can still write a message.',count?`${count} email recipient${count===1?'':'s'} selected. Review before opening your email app.`:'No email recipient is selected. Copy your draft for an official service form, or add a contact.',`<div class="choice-stack">${count?tile('Review selected recipients','Check addresses and To / Cc','selected','mail'):''}${tile('Browse more offices','Suggested offices and service channels','recipients','building')}${tile('Directory & more options','Opposition, school board or a verified contact','recipient-options','people')}</div>`,{next:'Write message →',action:'next-stage'});
 if(state.issue==='banking'&&flow.view==='recipients'&&flow.group==='main')return bankingRecipients(count);
 const available=['main','serviceRoutes','additional','finders'];if(!groups[flow.group]?.length&&flow.group!=='selected')flow.group=available.find(k=>groups[k].length)||'main';
 const list=groups[flow.group]||[];flow.page=Math.min(flow.page,Math.max(0,list.length-1));
 const labels={school:'School contacts',main:'Suggested offices',additional:'Additional offices',serviceRoutes:'Service channels',finders:'Official finders',selected:'Selected recipients'};
 const coverageText=coverage.status==='email'?`${coverage.emailCount} email matches${coverage.serviceRouteCount?' · '+coverage.serviceRouteCount+' service channels':''}`:coverage.status==='service'?'Service channel available · no matching email':'No matching email or service channel';
 return flowShell('Choose who receives it.','',`<div class="recipient-toolbar">${flowBtn('‹','contact-prev','secondary small',`aria-label="Previous office" ${flow.page?'':'disabled'}`)}${flowBtn(labels[flow.group]+(list.length?' · '+(flow.page+1)+'/'+list.length:'')+' ▾','recipient-groups','secondary small group-picker')}${flowBtn('⋯','recipient-options','secondary small','aria-label="Recipient options"')}</div><p id="recipient-coverage" data-coverage="${coverage.status}" class="flow-hint">${coverageText}</p>${list.length?flowContactCard(list[flow.page]):'<p class="flow-empty">No offices in this view. Try the directory or add a verified public contact.</p>'}`,{next:count?'Continue ('+count+') →':'Continue without email →',action:'recipients-done',footer:`<span id="selected-count" class="sr-only">${count} email recipients selected</span>`});
};
const promptPages=[['topic','Give it a short title.','A few words about the issue.',false],['concern','What needs to change?','Describe the concern, relevant dates or service involved.',true],['impact','How does it affect you?','Explain the effect on you or your community. Avoid sensitive identifiers.',false],['request','What action would help?','For example: a review, an explanation or a timeline.',false],['name','How would you like to sign?','Your name is optional.',false]];
messagePanel=function(){
 const rec=E.selectedContacts(state),v=flow.view;
 if(v==='message-start')return flowShell('Put it in your words.','Choose how you would like to start.',`<div class="choice-stack">${tile('Help me write','Short prompts build an editable draft','guide','message')}${tile('Write myself','Start with a subject and your own message','edit','mail')}</div><p class="flow-hint">The guided draft uses your words and local templates. Your message is not sent to an AI service.</p>`);
 if(v.startsWith('prompt-')){const i=Number(v.slice(7)),[key,title,hint,required]=promptPages[i];return flowShell(title,hint,`${['topic','name'].includes(key)?field(key,key==='topic'?'Issue title':'Your name',key==='topic'?'e.g. Accessible school transport':'Your name'):area(key,({concern:'Your concern',impact:'Effect on you or your community',request:'Requested action'})[key],'Write in your own words.',4)}<p class="flow-hint">Prompt ${i+1} of ${promptPages.length}${required?' · Required':' · Optional'}</p>`,{next:'Continue →',action:'prompt-next',skip:required?'':'Skip for now',skipAction:'prompt-next',cls:'writing-prompt'});}
 if(v==='style')return flowShell('Make the draft yours.','Choose a tone and letter framework.',`<p class="choice-label">Tone</p><div class="choice-row">${[['respectful','Constructive'],['firm','Firm & respectful']].map(([id,n])=>flowBtn(n,'preference','choice-pill',`data-key="tone" data-value="${id}" aria-pressed="${state.tone===id}"`)).join('')}</div><p class="choice-label">Letter framework</p><div class="choice-row">${[['en','English'],['fr','Français']].map(([id,n])=>flowBtn(n,'preference','choice-pill',`data-key="language" data-value="${id}" aria-pressed="${state.language===id}"`)).join('')}</div><p class="flow-hint">Your own words stay exactly as written; they are not translated.</p>${flowBtn(state.includePostal?'Postal code included ✓':'Include my postal code','include-postal','choice-pill',`aria-pressed="${state.includePostal}"`)}<p class="error" id="draft-error" role="status"></p>`,{next:'Build my draft →',action:'generate'});
 if(v==='review')return flowReview();
 if(v==='send-options')return flowShell('Open your draft with…','Uses your existing account. No email password is stored here.',`<div class="choice-stack">${[['default','My email app'],['gmail','Gmail in browser'],['outlook','Outlook in browser']].map(([id,n])=>tile(n,state.emailApp===id?'Current choice':'','email-app','mail',`data-value="${id}"`)).join('')}</div><p class="flow-hint">Opening Gmail or Outlook passes your recipients and draft to that service. You decide when to send.</p>`);
 const changed=state.body&&state.draftContext&&state.draftContext!==[state.province,state.city,state.municipality||'',state.ward,state.issue].join('|');
 return flowShell('Your message.',changed?'Location or issue changed. Update this letter before sending.':'Edit freely. You can attach files later in your email app.',`<div class="field subject-field"><label for="subject">Subject</label><input id="subject" data-bind="subject" maxlength="200" value="${esc(state.subject)}" placeholder="A clear subject"></div>${area('body','Message','Write your message here.',5)}<div class="inline-options">${flowBtn('Writing prompts','guide','text-button')}${flowBtn('Save, copy & QR','draft-tools','text-button')}</div>`,{next:'Review & open →',action:'review',cls:'message-editor'});
};
function flowReview(){
 const rec=E.selectedContacts(state),services=E.recipientGroups(state).serviceRoutes;
 return flowShell('Ready for your review.','Nothing is sent automatically.',`<div class="review-card"><button data-flow="review-recipients"><span>Recipients</span><b>${rec.length} selected · review To / Cc ›</b></button><button data-flow="edit"><span>Message</span><b>${esc(state.subject||'Add a subject')} ›</b></button><button data-flow="send-options"><span>Open with</span><b>${({default:'My email app',gmail:'Gmail in browser',outlook:'Outlook in browser'})[state.emailApp]} · Change ›</b></button></div><label class="checkrow review-check"><input id="review-confirm" type="checkbox">I have reviewed the recipients and message.</label><p id="send-error" class="error" role="status"></p><p class="flow-hint">Opening a draft shares its content with your email service. Check facts and official addresses. You press Send there.</p><div class="inline-options">${flowBtn('Save, copy & QR','draft-tools','text-button')}${services.length?flowBtn('Service channels','service-links','text-button'):''}</div>`,{footer:'<a class="button" id="send-link" href="#" aria-disabled="true">Open email draft ↗</a>'});
}

renderSidebar=function(){
 const issue=D.issues.find(i=>i.id===state.issue);$('#sidebar').innerHTML='';
 const summary=$('#flow-summary');if(summary)summary.innerHTML=`<button data-flow="summary" aria-label="Review or change your choices">${icon('pin')}<span>${esc(state.city||'Choose a community')}${issue?' · '+esc(issue.name):''}</span><b>Review ›</b></button>`;
};
const baseRender=render;
render=function(){
 if(flow.stateRef!==state){simple.pending=null;simple.manual=false;flow.stateRef=state;flow.history=[];flow.view=step===3?'edit':'start';flow.previousEditor=editor;}
 if(step===3&&editor==='edit'&&flow.previousEditor!=='edit')flow.view='edit';flow.previousEditor=editor;
 if(flow.lookupStarted&&lookup&&flow.view==='postal'){flow.lookupStarted=false;flow.history.push({view:'postal',stage:0,page:0,group:flow.group,district:0});flow.view='city-confirm';flow.district=0;}
 if(flow.view==='suggest'&&!locationPending&&state.locationConfirmed===false&&state.city)flow.view='city-confirm';
 simpleFrame();baseRender();$('#panel').dataset.view=flow.view;$('#panel').dataset.stage=String(step);
 if(['city','postal'].includes(flow.view)){const el=$('#'+flow.view);if(el){el.autocomplete=flow.view==='city'?'address-level2':'postal-code';if(flow.view==='city')el.setAttribute('list','cities');else{el.maxLength=8;el.autocapitalize='characters';}}}
 if(['ward','provRiding','fedRiding'].includes(flow.view))$('#'+flow.view)?.setAttribute('list','flow-field-options');
 if(flow.view==='postal'||flow.view==='suggest')$('#panel [data-flow$="-run"]')?.toggleAttribute('disabled',flow.view==='postal'?lookupPending:locationPending);
 $('#flow-content')?.scrollTo(0,0);
};
function flowChooseProvince(code){if(state.province!==code){cancelLocationSuggestion();clearLookup();invalidate();Object.assign(state,{province:code,city:'',municipality:'',ward:'',provRiding:'',fedRiding:'',schoolBoard:'',locationConfirmed:true});}flowMove('city');}
function flowChooseDistrict(id){const level=flowDistricts()[flow.district];if(!level)return;state.liveChosen=state.liveChosen.filter(id=>!state.liveReps.some(r=>r.id===id&&r.level===level));const r=state.liveReps.find(r=>r.id===id);const key={municipal:'ward',provincial:'provRiding',federal:'fedRiding'}[level];state[key]=r?.district||'';if(r){const group=lookupGroups(level).find(g=>g.reps.some(x=>x.id===id));state.liveChosen.push(...(group?.reps||[r]).map(x=>x.id));}invalidate();flow.history.push({view:'district',stage:step,page:flow.page,group:flow.group,district:flow.district});flow.district++;flow.page=0;if(flow.district>=flowDistricts().length)flow.view='location-review';render();$('#panel').focus({preventScroll:true});}
function flowBoardDone(){flowMove(step===2?'recipients':flow.returnView==='location-details'?'location-details':'location-review');}
function flowRecipientOptions(){modal(`<h2>Recipient options</h2><div class="choice-stack">${tile(state.opposition?'Opposition included ✓':'Include opposition','Relevant oversight offices only','opposition','people')}${state.levels.includes('school')?tile('Choose school authority',esc(state.schoolBoard||'Not selected'),'board','book'):''}${tile('Search the directory','Find another published office','directory-choose','building')}${tile('Add a verified contact','Use its published email and official source','custom-contact','mail')}${tile('Review selected recipients',E.selectedContacts(state).length+' selected','selected','check')}</div><p class="small">Access/privacy and specialist inboxes are only for their listed service. Coverage is broad but incomplete.</p>${state.opposition&&['NT','NU'].includes(state.province)?'<p>The Northwest Territories and Nunavut use consensus government and do not have a party-based Official Opposition.</p>':''}`);}
function flowDraftTools(){modal(`<h2>Keep or share your draft</h2><div class="choice-stack">${button('Save draft on this device','save','secondary')}${button('Copy message','copy','secondary')}${button('Copy recipients','copy-recipients','secondary')}${button('Download .txt','download','secondary')}${button('Email QR (opens email app)','share-email-qr','secondary')}${button('CivicPost QR (opens draft)','share-draft','secondary')}</div><p class="small">Saving keeps the draft on this device. Anyone with a shared QR or draft file can read its message and recipients.</p>`);}
const helpVideos = [
 {id: 'PNxok9-XdKY', title: 'CivicPost Canada Short', short: true},
];
const helpChannelUrl = 'https://www.youtube.com/@CivicPostCanada';

function showVideoHelp() {
 const videos = helpVideos.map(video => {
  const title = esc(video.title);
  const watchUrl = video.short ? 'https://www.youtube.com/shorts/' + video.id : 'https://www.youtube.com/watch?v=' + video.id;
  return `<section class="help-video">
   <h3>${title}</h3>
   <div class="help-video-controls">
    ${flowBtn('Play here', 'play-help-video', '', `data-value="${video.id}" aria-label="Play ${title} here"`)}
    <a href="${watchUrl}" target="_blank" rel="noopener noreferrer" aria-label="Watch ${title} on YouTube">Watch on YouTube ↗</a>
   </div>
  </section>`;
 }).join('');
 modal(`<h2>Help</h2><p>Choose a video to load the YouTube player. Videos need an internet connection.</p>
  ${videos}<p><a href="${helpChannelUrl}" target="_blank" rel="noopener noreferrer">CivicPost Canada on YouTube ↗</a></p>
  ${flowBtn('Back to menu', 'menu', 'secondary')}`);
 $('#dialog-content h2').setAttribute('tabindex', '-1');
 $('#dialog-content h2').focus();
}

function playHelpVideo(button) {
 const video = helpVideos.find(item => item.id === button.dataset.value);
 if (!video) return;
 const previous = $('#dialog-content .help-player');
 if (previous) {
  previous.closest('.help-video').querySelector('button').hidden = false;
  previous.remove();
 }
 const player = document.createElement('iframe');
 player.className = 'help-player' + (video.short ? ' portrait' : '');
 player.title = video.title;
 player.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
 player.allowFullscreen = true;
 // Send only the embedding origin. Draft URLs may contain a shared message.
 player.referrerPolicy = 'strict-origin';
 const src = new URL('https://www.youtube-nocookie.com/embed/' + video.id);
 src.searchParams.set('playsinline', '1');
 src.searchParams.set('autoplay', '1');
 if (location.hostname === 'appassets.androidplatform.net') {
  src.searchParams.set('widget_referrer', 'https://ca.civicpost.app');
 }
 player.src = src.href;
 button.closest('.help-video').querySelector('h3').after(player);
 button.hidden = true;
 player.focus();
}

$('#dialog').addEventListener('close', () => {
 if (!$('#dialog').open) $('#dialog-content .help-player')?.remove();
});

function flowMenu(){modal(`<h2>CivicPost</h2><div class="choice-stack">${tile('Review current choices','Location, issue and recipients','summary','check')}${tile('Campaigns','Alberta email campaigns','campaigns','mail')}${tile('Import QR / draft','Preview before loading','import','mail')}${tile('Saved drafts',saved.length+' on this device','saved','message')}${tile('Contact directory',R.stats.uniqueEmails.toLocaleString()+' distinct emails','directory','building')}${window.CivicDeveloper?tile('Developer options','Full CivicPost with GPS testing','developer-options','pin'):'<a class="choice-tile" href="https://civicpost.ca/?developer=1">'+icon('pin')+'<span><b>Developer options</b><small>Open the full GPS test page in your browser</small></span><span aria-hidden="true">›</span></a>'}${tile('Help','Watch CivicPost video guides','help','book')}${tile('Coverage & sources','Data, source dates and limitations','coverage','globe')}${tile('Privacy, terms & safety','Policies, data controls and advertising','about','lock')}</div><p class="small">Version 1.10.0 · Independent. Nonpartisan.</p>`);}
document.addEventListener('click',e=>{
 const t=e.target.closest('button,a');if(!t)return;
 if(t.dataset.issue){simple.pending=null;flow.history.push({view:'issues',stage:1,page:flow.page,group:flow.group});flow.page=0;flow.view=t.dataset.issue==='waste'?'service':'levels';}
 if(t.dataset.editor){flow.view=t.dataset.editor==='guide'?'prompt-0':'edit';}
 if(!t.dataset.flow)return;
 if(lookupPending&&lookupResult)lookupInteracted=true;
 e.preventDefault();e.stopImmediatePropagation();const a=t.dataset.flow,val=t.dataset.value;
 const close=()=>{if($('#dialog').open)$('#dialog').close();};
 if(a.startsWith('cp-')){simpleAction(a.slice(3),val);return;}
 if(a==='next-stage'&&step===0&&simple.active&&simple.pending){simpleContinue();return;}
 if(a==='campaigns'){showCampaignList();return;}
 if(a==='campaign-detail'){showCampaign(val);return;}
 if(a==='developer-options'){
  close();
  window.CivicDeveloper.open();
  return;
 }
 if(a==='help'){showVideoHelp();return;}
 if(a==='play-help-video'){playHelpVideo(t);return;}
 if(a==='banking-office'){bankingOfficeDialog(val);return;}
 if(a==='banking-riding'){setBankingRiding(val);return;}
 if(a==='banking-done'){close();return;}
 if(a==='back'){flowBack();return;}
 if(a==='page-next'||a==='page-prev'){flow.page+=a==='page-next'?1:-1;render();return;}
 if(a==='pick-province'){flowChooseProvince(val);return;}
 if(a==='city-done'){if(!state.province||!state.city.trim()){toast('Enter your province and community first.');return;}state.locationConfirmed=true;flowMove(flowMunicipalityPending()?'municipality':'location-review');return;}
 if(a==='edit-city'){flowMove(state.province?'city':'province');return;}
 if(a==='confirm-city'){state.locationConfirmed=true;flow.district=0;flowMove(flowMunicipalityPending()?'municipality':lookup&&flowDistricts().length?'district':'location-review');return;}
 if(a==='municipality'){flowMove('municipality');return;}
 if(a==='pick-municipality'){
  const choice=E.municipalityFor(state).choices.find(o=>o.name===val);if(!choice)return;
  state.municipality=choice.name;state.ward='';state.liveChosen=state.liveChosen.filter(id=>!state.liveReps.some(r=>r.id===id&&r.level==='municipal'));invalidate();flow.municipalitySkipped='';
  flowMove(step===2?'recipients':lookup&&flowDistricts().length?'district':'location-review');return;
 }
 if(a==='municipality-skip'){state.municipality='';state.ward='';state.liveChosen=state.liveChosen.filter(id=>!state.liveReps.some(r=>r.id===id&&r.level==='municipal'));invalidate();flow.municipalitySkipped=flowMunicipalityKey();flowMove(step===2?'recipients':'location-review');return;}
 if(a==='lookup-run'){flow.lookupStarted=true;startLookup();return;}
 if(a==='suggest-run'){suggestLocation();return;}
 if(a==='lookup-details'){flowLookupDetails();return;}
 if(a==='pick-district'||a==='district-skip'){flowChooseDistrict(a==='pick-district'?val:'');return;}
 if(a==='remember'){rememberLocation=!rememberLocation;if(rememberLocation)persistLocation();else try{localStorage.removeItem('civicpost-location-v1');}catch{}render();return;}
 if(a==='field-done'||a==='field-skip'){if(a==='field-skip'){state[flow.view]='';invalidate();}flowMove('location-details');return;}
 if(a==='pick-board'){state.schoolBoard=val;state.liveChosen=state.liveChosen.filter(id=>!state.liveReps.some(r=>r.id===id&&r.level==='school'));invalidate();flowBoardDone();return;}
 if(a==='board-done'){flowBoardDone();return;}
 if(a==='board-clear'){state.schoolBoard='';state.liveChosen=state.liveChosen.filter(id=>!state.liveReps.some(r=>r.id===id&&r.level==='school'));invalidate();flowBoardDone();return;}
 if(a==='location-privacy'){modal('<h2>Your location stays under your control.</h2><p>No street address is needed. Location is stored only when you choose Remember location, save a postal lookup or save a draft. Live office matching sends location and issue filters to Cloudflare. Keep personal details out of search fields.</p><p>Postal lookup sends only the postal code to Open North after reading the downloaded database. City suggestion sends your IP address to BigDataCloud. Optional GPS testing is available under Menu → Developer options. School eligibility and Indigenous affiliation require your own choice.</p>');return;}
 if(a==='next-stage'){go(Math.min(3,step+1));return;}
 if(a==='pick-service'||a==='service-skip'){state.serviceDetail=a==='pick-service'?val:'';invalidate();flowMove('levels');return;}
 if(a==='toggle-level'){state.levels=state.levels.includes(val)?state.levels.filter(l=>l!==val):[...state.levels,val];invalidate();render();return;}
 if(a==='issue-details'){const issue=D.issues.find(i=>i.id===state.issue);modal(`<h2>Who handles this issue?</h2><p>${esc(issue?.summary)}</p><p>${esc(issue?.hint)}</p><p>Topic group: ${esc(issue?.group)}</p><p>Municipal: roads, parks, transit and local services.<br>Provincial / territorial: education, health and provincial programs.<br>Federal: foreign affairs, citizenship and national policy.</p><p>Some issues involve more than one level. <a href="${D.responsibilities}" target="_blank" rel="noopener noreferrer">How responsibility works ↗</a></p>`);return;}
 if(a==='recipient-options'){flowRecipientOptions();return;}
 if(a==='recipient-groups'){const g=flowContactGroups();modal(`<h2>Which offices?</h2><div class="choice-stack">${[['main','Suggested offices'],['school','School contacts'],['additional','Additional offices'],['serviceRoutes','Official service channels'],['finders','Official finders'],['selected','Selected recipients']].map(([id,n])=>tile(n,g[id].length+' available','contact-group','building',`data-value="${id}"`)).join('')}</div>`);return;}
 if(a==='contact-group'){flow.group=val;flow.page=0;close();render();return;}
 if(a==='selected'){flow.group='selected';close();flowMove('recipients');return;}
 if(a==='opposition'){state.opposition=!state.opposition;render();flowRecipientOptions();return;}
 if(a==='contact-details'){flowContactDetails(val);return;}
 if(a==='mode'){state.recipientModes[t.dataset.id]=val;render();return;}
 if(a==='add-recipient'){const c=E.contactsFor(state).find(c=>c.id===val);if(!c?.email)return;const had=state.selected.includes(val);state.selected=state.selected.filter(id=>id!==val);if(!had){state.selected.push(val);if(flow.page+1<flowContactGroups()[flow.group].length)flow.page++;else{flowMove('recipients-done');return;}}render();return;}
 if(a==='next-contact'){const list=flowContactGroups()[flow.group]||[];if(flow.page+1<list.length){flow.page++;render();}else flowMove('recipients-done');return;}
 if(a==='contact-prev'){flow.page=Math.max(0,flow.page-1);render();return;}
 if(a==='custom-contact'){const temp=document.createElement('template');temp.innerHTML=classicUI.contacts();const el=[...temp.content.querySelectorAll('details')].find(d=>d.querySelector('summary')?.textContent==='Add a published office email');modal('<h2>Add a published office email</h2>'+el.querySelector('.details-content').innerHTML);return;}
 if(a==='directory-choose'){openDirectory('choose');return;}
 if(a==='guide'){editor='guide';close();flowMove('prompt-0');return;}
 if(a==='prompt-next'){const i=Number(flow.view.slice(7));if(i===1&&!state.concern.trim()){toast('Describe your concern so the letter reflects your issue.');$('#concern').focus();return;}flowMove(i+1<promptPages.length?'prompt-'+(i+1):'style');return;}
 if(a==='preference'){state[t.dataset.key]=val;render();return;}
 if(a==='include-postal'){state.includePostal=!state.includePostal;render();return;}
 if(a==='generate'){generate();return;}
 if(a==='email-app'){state.emailApp=val;flowMove('review');return;}
 if(a==='review-recipients'){modal(`<h2>Review every recipient</h2>${E.selectedContacts(state).map(c=>`<div class="review-address"><b>${state.recipientModes[c.id]==='cc'?'Cc':'To'}: ${esc(c.email)}</b><p>${esc(c.role)}${c.jurisdiction?' · '+esc(c.jurisdiction):''}</p>${flowBtn('Details & source','contact-details','text-button',`data-value="${esc(c.id)}"`)}</div>`).join('')||'<p>No email recipients selected.</p>'}${flowBtn('Change recipients','change-recipients','secondary')}`);return;}
 if(a==='change-recipients'){go(2);return;}
 if(a==='draft-tools'){flowDraftTools();return;}
 if(a==='service-links'){const routes=E.recipientGroups(state).serviceRoutes;modal(`<h2>Official service channels</h2><p>Copy your message for a form where offered. Opening a page does not submit it.</p>${routes.map(contactCard).join('')}`);return;}
 if(a==='summary'){modal(`<h2>Your choices so far</h2><div class="choice-stack">${tile('Location',esc([state.city,state.province,state.ward,state.provRiding,state.fedRiding,state.schoolBoard].filter(Boolean).join(' · ')),'change-location','pin')}${tile('Issue',esc(D.issues.find(i=>i.id===state.issue)?.name||'Not chosen'),'change-issue','message')}${tile('Recipients',E.selectedContacts(state).length+' selected','change-recipients','mail')}</div>`);return;}
 if(a==='change-location'){go(0);return;}if(a==='change-issue'){if(simple.active){close();flowMove('simple-issues',{stage:0});}else go(1);return;}
 if(a==='menu'){flowMenu();return;}if(a==='import'){showImportDraft();return;}if(a==='saved'){showSaved();return;}if(a==='directory'){openDirectory('browse');return;}if(a==='coverage'){coverage();return;}if(a==='about'){about();return;}
 if(['start','province','city','postal','suggest','location-review','location-details','ward','provRiding','fedRiding','board','board-manual','recipients','recipients-done','review','send-options','edit'].includes(a)){
  if(a==='board')flow.returnView=step===2?'recipients':'location-details';
  if(a==='province'&&lookupPending)clearLookup();
  if(a==='edit')editor='edit';
  if(a==='recipients')flow.group='main';
  close();flowMove(a);return;
 }
},true);
document.addEventListener('input',e=>{if(e.target.dataset.flowSearch==='board'){flow.search=e.target.value;flow.page=0;$('#flow-search-results').innerHTML=flowBoardResults(E.jurisdictions(state.province,'school').filter(x=>E.norm(x).includes(E.norm(flow.search))));}});
document.addEventListener('change',e=>{if(e.target.dataset.contact||e.target.dataset.mode)render();});
function fitFlowViewport(){const v=window.visualViewport,h=v?.height||window.innerHeight;document.documentElement.style.setProperty('--flow-height',window.top===window.self?h+'px':'100dvh');document.body.classList.toggle('compact-keyboard',h<500);}
window.visualViewport?.addEventListener('resize',fitFlowViewport);window.addEventListener('resize',fitFlowViewport);fitFlowViewport();
// Simple view reuses the existing location, lookup, editor and review state.
// Only the established routing IDs go to the office service.
const simple={active:true,pending:null,manual:false,query:'',topic:0};
const simpleTopics=[
 [
  "Disability supports",
  "disability",
  [
   "FSCD wait times",
   "AISH payments",
   "PDD services",
   "Respite care",
   "Disability program eligibility",
   "Support worker availability",
   "Delays in disability assessments",
   "Disability benefit appeals"
  ]
 ],
 [
  "Health care",
  "health",
  [
   "Hospital wait times",
   "Finding a family doctor",
   "Surgery delays",
   "Mental health services",
   "Ambulance response times",
   "Home care"
  ]
 ],
 [
  "Roads and city services",
  "roads",
  [
   "Snow removal",
   "Potholes",
   "Road repairs",
   "Sidewalk maintenance",
   "Crosswalk safety",
   "Road closures"
  ]
 ],
 [
  "Schools and education",
  "education",
  [
   "School services",
   "Class sizes",
   "School transportation",
   "Classroom supports",
   "School funding",
   "School closures"
  ]
 ],
 [
  "Immigration",
  "immigration",
  [
   "Immigration processing",
   "Citizenship delays",
   "Family sponsorship",
   "Study permits",
   "Work permits",
   "Permanent residence applications"
  ]
 ],
 [
  "Housing",
  "housing",
  [
   "Affordable housing",
   "Rental assistance",
   "Supportive housing",
   "Housing wait lists",
   "Tenant protections"
  ]
 ],
 [
  "Banking and finance",
  "banking",
  [
   "Access to halal home financing",
   "Bank fees",
   "Banking access",
   "Mortgage rules",
   "Consumer protections"
  ]
 ],
 [
  "Environment",
  "climate",
  [
   "Wildlife protection",
   "Air quality",
   "Water pollution",
   "Habitat conservation",
   "Industrial emissions"
  ]
 ],
 [
  "Taxes and benefits",
  "tax",
  [
   "Canada Child Benefit",
   "Disability Tax Credit",
   "Income tax refunds",
   "GST credit",
   "Tax filing assistance"
  ]
 ],
 [
  "Public transit",
  "transit",
  [
   "Bus frequency",
   "Transit fares",
   "Accessible transit",
   "Bus stop safety",
   "Transit routes"
  ]
 ],
 [
  "Waste, water & local services",
  "waste",
  [
   "Waste, water & local services"
  ]
 ],
 [
  "Parks, recreation & libraries",
  "parks",
  [
   "Parks, recreation & libraries"
  ]
 ],
 [
  "Community safety",
  "safety",
  [
   "Community safety"
  ]
 ],
 [
  "Employment & labour",
  "work",
  [
   "Employment & labour"
  ]
 ],
 [
  "Foreign policy & international affairs",
  "foreign",
  [
   "Foreign policy & international affairs"
  ]
 ],
 [
  "Indigenous & community governance",
  "indigenous",
  [
   "Indigenous & community governance"
  ]
 ],
 [
  "Access to information & privacy",
  "information",
  [
   "Access to information & privacy"
  ]
 ],
 [
  "Student & family support",
  "student-support",
  [
   "Student & family support"
  ]
 ]
];
const simpleSwitch=document.createElement('button');
simpleSwitch.className='quiet';simpleSwitch.id='view-switch';
$('.header-actions').prepend(simpleSwitch);
function simpleFrame(){
 document.body.classList.toggle('cp-simple',simple.active);
 document.body.classList.toggle('cp-landing',flow.view.startsWith('simple-'));
 simpleSwitch.textContent=simple.active?'Classic view':'Simple view';
 simpleSwitch.setAttribute('aria-label',simple.active?'Use classic view':'Use simple view');
}
simpleSwitch.onclick=()=>{
 policePlaces=[];simple.active=!simple.active;simple.pending=null;simple.manual=false;
 flow.history=[];flowMove(simple.active?'simple-home':'start',{stage:0,remember:false});
};
function simpleList(rows,max,label){
 if(rows.length<=max)return rows.join('');
 return rows.slice(0,max).join('')+'<details class="cp-more"><summary>Show '+(rows.length-max)+' more '+label+'</summary>'+rows.slice(max).join('')+'</details>';
}
const simpleTile=(name,action,key,help='',symbol='message')=>tile(esc(name),esc(help),'cp-'+action,symbol,'data-value="'+esc(key)+'"');
function simpleResults(input){
 const q=E.norm(input),found=[],categories=[];
 for(const [name,key,aliases] of [['Combat hate','hate','racism reporting discrimination islamophobia antisemitism bias'],['Halt tax increases','tax','property income taxes municipal provincial federal']]){
  if(!q||E.norm(name+' '+aliases).includes(q))found.push(simpleTile(name,key,''));
 }
 simpleTopics.forEach(([title,id,items],i)=>{
  if(!q)categories.push(simpleTile(title,'group',i));
  else items.forEach((item,j)=>{if(E.norm(title+' '+item).includes(q))found.push(simpleTile(item,'pick',i+'-'+j,title));});
 });
 return found.join('')+simpleList(categories,5,'categories')||'<p>No matching issue. Try a shorter search.</p>';
}
function simpleScreen(v){
 const stack=body=>'<div class="choice-stack cp-list">'+body+'</div>';
 if(v==='simple-home')return flowShell('Make your voice heard.','Choose an issue. CivicPost finds your Canadian representatives and drafts an email you can edit and send from your own inbox.',
 stack('<div class="cp-scene"><svg viewBox="0 0 340 114" fill="#b3d7c9"><circle cx="248" cy="42" r="34" fill="#ffda92"/><path d="M0 97Q65 43 137 80T340 73V111H0" fill="#d6eae2"/><path d="M45 108V75h31V51h32v56M235 109V63h22V47h23v61"/><g stroke="#175849" stroke-width="2" stroke-linejoin="round"><path fill="#fffdf4" d="M115 107V62h110v45M107 62l63-29 63 29zM170 33V7"/><g stroke="none" fill="#c22337"><path d="M171 7h28v14h-28z"/><path fill="white" d="M178 7h14v14h-14z"/><path transform="translate(179 8) scale(.375)" d="M16 1l-3 6-3-2 1 10-5-5-1 3-5-1 2 6-2 1 9 6-1 3 7-1v5h2v-5l7 1-1-3 9-6-2-1 2-6-5 1-1-3-5 5 1-10-3 2z"/></g><path d="M110 69h120m-110 31h100M104 107h132M129 69v31m15-31v31m52-31v31m15-31v31M161 100V79a9 9 0 0 1 18 0v21"/><circle cx="170" cy="51" r="4" fill="#ffda92"/><path d="M26 108h289M54 41l6 4 6-4m12-14 5 3 5-3" fill="none"/></g><path fill="#438573" d="M6 107q0-28 22-18 7-41 26 0 29-7 32 18M251 107q1-27 19-19 22-55 38 0 21-4 28 19"/></svg></div>'+simpleTile('Raise an issue','issues','','Find your representatives or get help reporting hate.')+
 simpleTile('Join a campaign','campaigns','','Start with a ready-to-edit email.','mail')+
 flowBtn('Quick email · Shorter FSCD wait times →','cp-quick','secondary cp-quick')+
 '<p class="flow-hint">Free · No account · No ads · Independent of government</p>'),
 {back:false,footer:'<button class="text-button" data-legal="home">Privacy, terms &amp; safety</button>'});
 if(v==='simple-issues')return flowShell('What’s the issue?','',`<input type="search" id="cp-query" aria-label="Search issues" placeholder="Search issues, e.g. FSCD" value="${esc(simple.query)}"><div class="choice-stack cp-list" id="cp-results">${simpleResults(simple.query)}</div>`);
 if(v==='simple-group'){
  const [name,id,items]=simpleTopics[simple.topic];
  return flowShell(esc(name),'Choose the closest match.',stack(simpleList(items.map((s,j)=>simpleTile(s,'pick',simple.topic+'-'+j)),4,'issues')));
 }
 if(v==='simple-tax')return flowShell('Halt tax increases','Which tax are you concerned about?',stack(['Municipal property tax','Provincial or territorial tax','Federal tax'].map((s,i)=>simpleTile(s,'tax-level',i)).join('')));
 if(v==='simple-hate')return flowShell('Combat hate',policeUrgent,stack(
 simpleTile('Report a hate incident','report','','Find police reporting options.','pin')+
 simpleTile('Ask for action against hate','prevent','','Write about prevention and support.','mail')+
 '<p>Emailing representatives does not file a police report. Leave out identifying details.</p>'));
 if(v==='simple-report')return policeScreen();
}
// Official police directory snapshots checked 2026-12-19. See docs/REPORTING.md.
// ! marks a published non-emergency line, ~ a general inquiry line.
const policeRegions={"AB":["https://rcmp.ca/en/alberta/detachments","Airdrie!403-945-7267|Athabasca!780-675-4252|Banff!403-762-2226|Barrhead!780-674-2696|Bashaw!780-372-3593|Bassano!403-641-3677|Beaumont!780-929-7400|Beaverlodge!780-354-2485|Beiseker!403-947-3496|Blackfalds!403-885-3333|Bonnyville~780-343-7200|Bow Island!403-545-2100|Boyle!780-689-3622|Brooks!403-362-5535|Camrose!780-672-3341|Canmore!403-678-5516|Cardston!403-653-4931|Chateh!780-321-3753|Chestermere!403-204-8900|Claresholm!403-625-4444|Coaldale!403-345-5000|Cochrane!403-932-2211|Cold Lake!780-594-3301|Consort!403-577-3000|Coronation!403-578-3622|Crowsnest Pass!403-562-2866|Devon!780-987-3413|Didsbury!403-335-3381|Drayton Valley!780-542-4456|Drumheller!403-823-2630|Edmonton International Airport~780-890-4333|Edson!780-723-8800|Elk Point!780-724-3829|Evansburg!780-727-4446|Fairview!780-835-2211|Faust!780-355-3609|Fort Chipewyan!780-697-3665|Fort Macleod!403-553-4406|Fort Saskatchewan!780-992-6100|Fort Vermilion!780-927-3255|Fox Creek!780-622-3740|Fox Lake!780-659-2080|Gleichen!403-734-3923|Grande Cache!780-827-2222|Grande Prairie City!780-830-5700|Grimshaw!780-624-6611|Hanna!403-854-3391|High Level!780-926-2226|High Prairie!780-523-3378|High River!403-652-2356|Hinton!780-865-5544|Innisfail!403-227-3341|Jasper!780-852-4848|Killam!780-385-3502|Kitscoty!780-846-2897|Lac La Biche!780-623-4380|Lake Louise!403-522-3811|Langdon!403-934-3535|Leduc!780-980-7267|Lloydminster!780-808-8400|Manning!780-836-3007|Maskwacis (Hobbema)!780-585-3767|Mayerthorpe!780-786-2800|McLennan!780-324-3061|Milk River!403-647-3955|Morinville!780-939-4520|Nanton!403-646-2444|Okotoks!403-938-4202|Olds!403-556-3323|Oyen!403-664-3883|Parkland!825-220-7267|Peace River!780-624-6611|Picture Butte!403-732-4429|Piikani Nation!403-965-2000|Pincher Creek!403-627-6000|Ponoka!403-783-4471|Provost!780-753-2214|Raymond / Magrath!403-752-3351|Red Deer City!403-406-2200|Red Earth Creek!780-649-3990|Redcliff!403-548-2222|Redwater!780-942-3600|Rimbey!403-843-2223|Rocky Mountain House!403-845-2881|Slave Lake!780-849-3045|Smoky Lake!780-656-3691|Spirit River!780-864-3533|St. Albert!780-458-7700|St. Paul!780-645-8888|Stettler!403-742-3381|Stoney Nakoda|Strathcona County!780-467-7741|Strathmore!403-934-3535|Sundre!403-638-3655|Swan Hills!780-333-4459|Sylvan Lake!403-887-3333|Taber-Vauxhall!403-223-4446|Thorsby!780-789-3950|Three Hills!403-443-5538|Tofield!780-662-3352|Two Hills!780-657-2760|Valleyview!780-524-3343|Vegreville!780-632-2155|Vermilion!780-853-5781|Viking!780-336-3434|Vulcan!403-485-2266|Wabasca!780-891-3765|Wainwright!780-842-4461|Waterton Park!403-859-2244|Westlock!780-349-4491|Wetaskiwin!780-312-7267|Whitecourt!780-778-5454"],"BC":["https://rcmp.ca/en/bc/contact/detachments","Agassiz|Ahousaht|Alert Bay|Alexis Creek|Anahim Lake|Armstrong|Ashcroft|Atlin|Barriere|Bella Bella|Bella Coola|Boston Bar|Bowen Island|Burnaby|Burns Lake|Campbell River|Castlegar|Chase|Chetwynd|Chilliwack|Clearwater|Clinton|Columbia Valley|Comox Valley|Coquitlam|Cranbrook|Creston|Daajing Giids|Dawson Creek|Dease Lake|Elkford|Enderby|Falkland|Fernie|Fort St. James|Fort St. John|Fraser Lake|Gabriola|Golden|Grand Forks|Hope|Houston|Hudson’s Hope|Kaslo|Kelowna|Keremeos|Kimberley|Kitimat|Ladysmith|Lake Country|Lake Cowichan|Langley|Lillooet|Lisims-Nass Valley|Logan Lake|Lumby|Lytton|Mackenzie|Maple Ridge|Masset|McBride|Merritt|Midway|Mission|Nakusp|Nanaimo|Nelson|New Hazelton|Nootka Sound|North Cowichan/Duncan|North Vancouver|Northern Rockies|Oliver|Osoyoos|Outer Gulf Islands|Pemberton|Penticton|Pitt Meadows|Port Alberni|Port Alice|Port Hardy|Port McNeill|Powell River|Prince George|Prince Rupert|Princeton|Quadra Island|Quesnel|Revelstoke|Richmond|Salmo|Salmon Arm|Salt Spring Island|Sayward|Shawnigan Lake|Sicamous|Sidney North Saanich|Slocan Lake|Smithers|Sooke|Sparwood|Squamish|Stewart|Summerland|Sunshine Coast|Takla Landing|Telegraph Creek|Terrace|Texada Island|Tofino|Trail|Tsay Keh Dene|Tumbler Ridge|Ucluelet|University|Upper Fraser Valley|Valemount|Vanderhoof|Vernon North Okanagan|West Kelowna|West Shore"],"MB":["https://rcmp.ca/en/manitoba/detachments?wbdisable=false","Emerson~204-373-2505|Sprague~204-437-2041|Killarney~204-523-7293|Deloraine~204-747-2810|Morden~204-822-4476|Boissevain~204-534-7262|Manitou~204-242-2017|Melita~204-522-3213|Morris~204-746-6355|St. Pierre-Jolys~204-433-7908|Carman~204-745-6760|Steinbach~204-326-4452|Reston~204-877-3871|Treherne~204-723-2024|Souris~204-483-2854|Falcon Beach~204-349-8035|Virden~204-748-2046|Brandon~204-726-7522|Carberry~204-834-2905|Headingley~204-888-0358|Oakbank~204-444-3847|Whitemouth~204-348-2935|Red River North~204-667-6519|Portage La Prairie~204-857-4445|Beausejour~204-268-2612|Minnedosa~204-867-2916|Stonewall~204-467-5015|Pinawa~204-753-2217|Selkirk~204-482-1222|Hamiota~204-764-2732|Neepawa~204-476-7340|Lac du Bonnet~204-345-6311|Shoal Lake~204-759-2390|Elphinstone~204-625-2090|Grand Marais~204-754-3494|Powerview~204-367-8728|Amaranth~204-843-2309|Gimli~204-642-5106|Lundar~204-762-5088|Russell~204-773-3051|Ste. Rose du Lac~204-447-3082|Fisher Branch~204-372-6329|Dauphin~204-622-5020|Ashern~204-768-2311|Roblin~204-937-8054|Winnipegosis~204-656-7003|Gypsumville~204-659-5224|Bloodvein~204-395-2311|Little Grand Rapids~204-397-2249|Swan River~204-734-4686|Poplar River~204-244-2745|Chemawawin Cree Nation~204-329-2004|Grand Rapids~204-639-2469|Moose Lake~204-678-2399|The Pas~204-627-6204|Island Lake~204-456-2290|Norway House~204-359-4955|Gods Lake Narrows~204-335-2260|Cranberry Portage~204-472-4044|Cross Lake~204-676-2600|Flin Flon~204-687-1423|Snow Lake~204-358-7723|Wabowden~204-689-2685|Oxford House~204-538-2046|Thompson~204-677-6909|Pukatawagan~204-553-2342|Nelson House~204-484-2837|Shamattawa~204-565-2351|Gillam~204-652-2436|Leaf Rapids~204-473-2944|Lynn Lake~204-356-8862|Churchill~204-675-2551|Winnipeg Airport~204-984-1607|Berens River~204-669-3268|Wasagaming~204-848-2659|Peguis~204-372-6329|South Indian Lake~204-374-2029|Niverville~204-388-7060"],"SK":["https://www.rcmp.ca/en/saskatchewan/detachments","Ahtahkakoop~306-468-2969|Assiniboia~306-642-7110|Battlefords~306-446-1720|Beauval~306-288-6400|Big River~306-469-2590|Biggar~306-948-6600|Black Lake~306-439-2185|Blaine Lake~306-497-3600|Broadview~306-696-5200|Buffalo Narrows~306-235-6660|Canora~306-563-4700|Carlyle~306-453-6707|Carnduff~306-482-4400|Carrot River~306-768-1200|Coronach~306-267-1830|Craik~306-734-5200|Creighton~306-688-8888|Cumberland House~306-888-5550|Cut Knife~306-398-3500|Deschambault Lake~306-632-2392|Esterhazy~306-745-4740|Estevan~306-637-4400|Fond Du Lac~306-686-2060|Fort Qu'Appelle~306-332-2222|Gravelbourg~306-648-4350|Green Lake~306-832-4810|Hudson Bay~306-865-5550|Humboldt~306-682-2535|Île-à-la-Crosse~306-833-6300|Indian Head~306-695-5200|Kamsack~306-542-5560|Kindersley~306-463-4642|La Loche~306-822-2010|La Ronge~306-425-6730|Lanigan~306-365-1370|Leader~306-628-4600|Loon Lake~306-837-2440|Lumsden~306-731-4270|Maidstone~306-893-4800|Maple Creek~306-662-5550|Martensville~306-975-1610|Meadow Lake~306-236-2570|Melfort~306-752-6420|Melville~306-728-1700|Milestone~306-436-6250|Moose Jaw~306-691-4670|Moosomin~306-435-3361|Morse~306-629-4100|Nipawin~306-862-6270|Onion Lake~306-344-5550|Outlook~306-867-5440|Pelican Narrows~306-632-3300|Pierceland~306-839-3330|Pinehouse~306-884-2400|Ponteix~306-625-6400|Prince Albert~306-765-5500|Punnichy~306-835-5200|Rose Valley~306-322-2550|Rosetown~306-882-5700|Rosthern~306-232-6400|Sandy Bay~306-754-4600|Saskatoon~306-975-5145|Shaunavon~306-297-5550|Shellbrook~306-747-2606|Southend~306-758-5670|Southey~306-726-5230|Spiritwood~306-883-4210|Swift Current Municipal~306-778-4870|Swift Current Rural~306-778-5550|Tisdale~306-878-3810|Turtleford~306-845-4520|Unity~306-228-6300|Wadena~306-338-6500|Wakaw~306-233-5810|Warman~306-975-1670|Waskesiu Lake~306-663-4400|Watrous~306-946-3316|Weyburn~306-848-4640|White Butte~306-781-5050|Wollaston Lake~306-633-1200|Wynyard~306-554-5550|Yorkton~306-786-2400"],"NB":["https://rcmp.ca/en/nb/detachments","Blackville~506-843-9400|Caledonia Region~506-387-2222|Campbellton~506-789-6000|Campobello Island~506-755-1130|Caraquet~506-726-5222|Chaleur Region~506-548-7771|Chipman~506-357-4300|Codiac Regional~506-857-2400|Doaktown~506-365-4700|Elsipogtog First Nation~506-523-8282|Grand Bay-Westfield~506-757-1020|Grand Manan~506-662-1210|Hampton~506-832-5566|Irishtown~506-387-2222|Keswick~506-357-4300|Lamèque~506-344-2006|McAdam~506-784-1205|Minto~506-327-1820|Nackawic~506-575-6200|Neguac~506-776-3000|New Maryland~506-357-4300|Oromocto~506-357-4300|Perth-Andover~506-273-5000|Richibucto~506-523-4611|Rogersville~506-775-0026|Sackville~506-364-5023|Saint-Léonard~506-473-3137|Saint-Quentin~506-235-2149|Shediac~506-533-5151|Saint Andrews~506-755-1130|St. George~506-755-1130|St. Stephen~506-466-7030|Sunny Corner~506-836-6000|Sussex~506-433-7700|Tobique First Nation~506-273-5003|Tracadie~506-393-3000|Western Valley~506-325-3000|Clair~506-992-1198"],"NS":["https://rcmp.ca/en/nova-scotia/detachments","Amherst~902-667-3859|Antigonish~902-863-6500|Arichat~902-226-2533|Baddeck~902-295-2350|Barrington~902-637-2325|Bible Hill~902-893-6820|Bridgetown~902-665-4481|Bridgewater~902-527-5555|Canso~902-366-2440|Chapel Island~902-535-2120|Chester~902-275-3583|Chéticamp~902-224-2050|Cole Harbour~902-244-7208|Digby~902-245-2579|Enfield~902-883-7077|Eskasoni~902-379-2822|Guysborough~902-533-3801|RCMP Halifax Regional~1-800-803-7267|Ingonish Beach~902-285-2021|Inverness~902-258-2213|Lower Sackville~902-244-7208|Lunenburg Town~902-634-8674|Meteghan~902-645-2326|Middleton~902-825-2000|Millbrook~902-893-6819|Mount Uniacke~902-866-7267|Musquodoboit Harbour~902-889-3300|North Central~902-384-3401|Oxford~902-447-2525|Parrsboro~902-254-2424|Pictou~902-485-4333|Port Hawkesbury~902-625-2220|Preston~902-426-1607|Pugwash~902-243-2181|Liverpool~902-354-5721|Rawdon~902-632-2424|Sheet Harbour~902-885-2510|Shelburne~902-875-2490|Sherbrooke~902-522-2200|Sipekne'katik~902-758-3388|Springhill~902-597-3779|St. Peter's~902-535-2002|Stellarton~902-755-4141|Stewiacke~902-639-2366|Tantallon~902-826-3100|Tatamagouche~902-657-2040|Wagmatcook~902-295-2350|Waycobah~902-756-3371|West Hants~902-798-2207|Wolfville~902-542-3817|Yarmouth Town~902-742-8777|Yarmouth Rural~902-742-9106"],"PE":["https://rcmp.ca/en/pei/detachments?wbdisable=true","Kings District~902-838-9300|Stratford~902-367-9300|Souris~902-687-9300|East Prince~902-436-9300|West Prince~902-853-9300|Queens District~902-368-9300"],"NL":["https://www.rcmp.ca/en/nl/detachments","Baie Verte~709-532-4221|Bay D'Espoir~709-882-2230|Bay Roberts~709-786-2118|Bay St. George~709-643-2118|Bell Island~709-488-3312|Bonavista~709-468-7333|Burgeo~709-886-2241|Burin Peninsula~709-279-3001|Carmanville~709-534-2686|Cartwright~709-938-7218|Channel-Port aux Basques~709-695-2149|Clarenville~709-466-3211|Corner Brook~709-637-4433|Deer Lake~709-635-2173|Ferryland~709-432-2440|Flower's Cove~709-456-2500|Fogo Island~709-266-2251|Forteau~709-931-2790|Gander~709-256-6841|Glovertown~709-533-2828|Grand Falls-Windsor~709-489-2121|Happy Valley-Goose Bay~709-896-3383|Harbour Breton~709-885-2320|Harbour Grace~709-596-5014|Holyrood~709-229-3892|Hopedale~709-933-3820|Lewisporte~709-535-8637|Makkovik~709-923-2317|Mary's Harbour~709-921-6229|Nain~709-922-2862|Natuashish~709-478-8900|New-Wes-Valley~709-536-2419|Placentia~709-227-2000|Port Saunders~709-861-3555|Rigolet~709-947-3400|Rocky Harbour~709-458-2222|Roddickton~709-457-2468|Sheshatshiu|Springdale~709-673-3864|St. Anthony~709-454-3543|Twillingate~709-884-2811|Whitbourne~709-759-2600"],"YT":["https://rcmp.ca/en/yukon/detachments?wbdisable=true","Beaver Creek~867-862-5555|Carcross~867-821-5555|Carmacks~867-863-5555|Dawson City~867-993-5555|Faro~867-994-5555|Haines Junction~867-634-5555|Mayo~867-996-5555|Old Crow~867-966-5555|Pelly Crossing~867-537-5555|Ross River~867-969-5555|Teslin~867-390-5555|Watson Lake~867-536-5555|M Division Headquarters and Whitehorse~867-667-5551"],"NT":["https://rcmp.ca/en/nwt/detachments","Aklavik|Behchokǫ̀|Délı̨nę|Fort Good Hope|Fort Liard|Fort McPherson|Fort Providence|Fort Resolution|Fort Simpson|Fort Smith|Hay River|Inuvik|Łutselkʼe|Norman Wells|Paulatuk|Sachs Harbour|Tuktoyaktuk|Tulita|Ulukhaktok|Whatì|G Division Headquarters and Yellowknife"],"NU":["https://rcmp.ca/en/nunavut/detachments","Arctic Bay~867-439-0123|Arviat~867-857-0123|Baker Lake~867-793-0123|Cambridge Bay~867-983-0123|Kinngait~867-897-0123|Chesterfield Inlet~867-898-0123|Clyde River~867-924-0123|Coral Harbour~867-925-0123|Gjoa Haven~867-360-0123|Grise Fiord~867-980-0123|Igloolik~867-934-0123|V Division Headquarters and Iqaluit~867-979-0123|Kimmirut~867-939-0123|Kugaaruk~867-769-0123|Kugluktuk~867-982-0123|Naujaat~867-462-0123|Pangnirtung~867-473-0123|Pond Inlet~867-899-0123|Qikiqtarjuaq~867-927-0123|Rankin Inlet~867-645-0123|Resolute~867-252-0123|Sanikiluaq~867-266-0123|Sanirajak~867-928-0123|Taloyoak~867-561-0123|Whale Cove~867-896-0123"],"ON":["https://www.opp.ca/index.php?id=125",""],"QC":["https://www.quebec.ca/securite-situations-urgence/police-prevention-criminalite/trouver-service-police",""]};
const cityPolice=[["AB","Edmonton","Edmonton","https://www.edmontonpolice.ca/reporthate","780-423-4567"],["AB","Calgary","Calgary","https://www.calgarypolice.ca/public-safety/crimes-and-investigations/hate-motivated-crimes-and-incidents.html","403-266-1234"],["AB","Lethbridge","Lethbridge","https://www.lethbridgepolice.ca/community-safety/hate-and-bias-motivated-crime/",""],["AB","Medicine Hat","Medicine Hat","https://www.mhps.ca/posts/post/72",""],["BC","Vancouver","Vancouver","https://vpd.ca/report-a-crime/report-a-hate-crime/","604-717-3321"],["BC","Surrey","Surrey","https://surreypolice.ca/report-hate-crime","604-599-0502"],["BC","Victoria|Esquimalt","Victoria","https://www.vicpd.ca/Contact%20Us/contact",""],["BC","Abbotsford","Abbotsford","https://www.abbypd.ca/report-a-crime",""],["BC","Delta","Delta","https://www.deltapolice.ca/report/phone",""],["BC","Saanich","Saanich","https://saanichpolice.ca/services-and-reporting/non-emergency-reporting/",""],["SK","Saskatoon","Saskatoon","https://www.saskatoonpolice.ca/onlinereporting/hatecrime/","306-975-8300"],["SK","Regina","Regina","https://www.reginapolice.ca/Contact/","306-777-6500"],["MB","Winnipeg","Winnipeg","https://www.winnipeg.ca/police/services/reporting-emergencies-non-emergencies",""],["ON","Toronto|Scarborough|North York|Etobicoke|East York","Toronto","https://www.tps.ca/contact/416-808-2222-police-non-emergency/","416-808-2222"],["ON","Ottawa|Nepean|Kanata|Orleans","Ottawa","https://www.ottawapolice.ca/en/sections-and-units/investigative-units/hate-and-bias-crime/","613-236-1222"],["ON","Hamilton","Hamilton","https://hamiltonpolice.on.ca/report-crime/online-reporting/report-hate-crime-online",""],["ON","London","London","https://www.londonpolice.ca/crime-prevention/hate-crimes/",""],["ON","Mississauga|Brampton","Peel","https://www.peelpolice.ca/contact-us",""],["ON","Oakville|Burlington|Milton|Halton Hills","Halton","https://www.haltonpolice.ca/community-resources/hate-and-bias-motivated-crimes/",""],["ON","Markham|Vaughan|Richmond Hill|Aurora|Newmarket","York","https://www.yrp.ca/stay-safe/personal-safety/hate-crimes",""],["ON","St Catharines|Niagara Falls|Welland|Thorold","Niagara","https://www.niagarapolice.ca/what-we-do/equity-diversity-and-inclusion/report-hate/",""],["ON","Kingston","Kingston","https://www.kingstonpolice.ca/learn/hate-crimes/",""],["QC","Montréal","Montreal","https://spvm.qc.ca/en/Fiches/Details/Hate-crimes-and-hate-incidents",""],["QC","Québec|Quebec City","Quebec","https://www.ville.quebec.qc.ca/nous_joindre/911/ligne-non-urgente.aspx",""],["QC","Gatineau","Gatineau","https://www.gatineau.ca/portail/default.aspx?c=en-CA&p=police%2Fnous_joindre",""],["NB","Fredericton","Fredericton","https://www.fredericton.ca/resident-services/public-safety/police-force/report-crime",""],["NB","Saint John","Saint John","https://saintjohnpolice.ca/contact/report-it/non-emergency-call-506-648-3333/",""],["ON","Windsor","Windsor","https://windsorpolice.ca/contactus/non-emergency",""],["ON","Ajax|Pickering|Whitby|Oshawa","Durham","https://www.drps.ca/about-us/contact-us/",""],["MB","Brandon","Brandon","https://www.brandon.ca/emergency-services/police-service/contact-us/",""],["PE","Charlottetown","Charlottetown","https://www.charlottetown.ca/contact_us/police_department",""],["NL","St John's|Mount Pearl|Corner Brook|Labrador City|Wabush","Royal Newfoundland Constabulary","https://www.rnc.gov.nl.ca/contact-directory/",""],["ON","Waterloo|Kitchener|Cambridge","Waterloo Regional","https://www.wrps.on.ca/",""]];
const policeUrgent='Immediate danger or crime in progress? Call 911 where available or your local emergency number. In Nunavut, use the local RCMP prefix plus 1111.';
const policeLink=(url,label)=>'<a class="choice-tile" target="_blank" rel="noopener noreferrer" href="'+esc(url)+'"><span><b>'+esc(label)+' ↗</b></span></a>';
function policeRoutes(p,city){
 const [url,rows]=policeRegions[p],key=E.norm(city),name=D.provinces.find(x=>x.code===p).name;
 const local=cityPolice.find(r=>r[0]===p&&r[1].split('|').some(x=>E.norm(x)===key));
 const aliases={NB:{moncton:'codiacregional',dieppe:'codiacregional',riverview:'codiacregional'},NS:{halifax:'rcmphalifaxregional',dartmouth:'rcmphalifaxregional'},AB:{nisku:'leduc',reddeer:'reddeercity',sherwoodpark:'strathconacounty'}};
 const match=key&&rows.split('|').find(r=>E.norm(r.split(/[!~]/)[0].replace(/^.*Headquarters and /,''))===(aliases[p]?.[key]||key));
 let body='<h3>'+esc([city,name].filter(Boolean).join(', '))+'</h3>';
 if(p==='NS'&&['halifax','dartmouth'].includes(key))body+='<b>Halifax Regional Police · Non-emergency · 902-490-5020</b>';
 if(local){
  body+=policeLink(local[3],local[2]+(p==='NL'?'':' police')+' · reporting information');
  if(local[4])body+='<b>Non-emergency · '+local[4]+'</b>';
 }else if(match){
  const [station,num]=match.split(/[!~]/);
  body+=policeLink(url+'#:~:text='+encodeURIComponent(station),'RCMP · '+station.replace(/^RCMP /,''));
  if(num)body+='<b>'+(match.includes('!')?'Non-emergency':'General inquiries')+' · '+num+'</b>';
 }else body+='<p>No specific service confirmed. Find the police serving the incident location below.</p>';
 body+='<p>Confirm jurisdiction before sharing details. Municipal or Indigenous police may serve this area. Call the local police service if its online form excludes hate incidents.</p>';
 if(p==='ON')body+=policeLink('https://jobs.oacp.ca/find-a-service/','Ontario police service map');
 if(p==='NL'&&!local)body+=policeLink('https://www.rnc.gov.nl.ca/contact-directory/','Royal Newfoundland Constabulary');
 if(p==='BC')body+=policeLink('https://www.ecomm911.ca/non-emergency-calls/find-your-local-non-emergency-numbers/','B.C. police numbers');
 return body+policeLink(url,p==='QC'?'Québec police directory':p==='ON'?'Ontario Provincial Police':name+' RCMP directory');
}
let policePlaces=[];
function policeScreen(){
 const gps=window.CivicDeveloper?.nearby?flowBtn('Use GPS at the incident location','cp-find-gps'):policeLink('https://civicpost.ca/#find-police','Use GPS in your browser');
 return flowShell('Report a hate incident',policeUrgent,
 '<div class="choice-stack cp-list"><p>Where did it happen? CivicPost helps you contact police. It does not take incident details or file reports.</p>'+
 '<div id="police-result" role="status" tabindex="-1" class="choice-stack"></div>'+
 '<div id="police-search" class="choice-stack">'+gps+
 '<label class="field">Incident postal code<input id="incident-code" autocomplete="off" maxlength="7" placeholder="A1A 1A1"></label>'+
 flowBtn('Find police options','cp-find-code','')+
 '<label class="field">Or choose a province or territory<select id="incident-region"><option value="">Choose area</option>'+
 D.provinces.map(p=>'<option value="'+esc(p.code)+'">'+esc(p.name)+'</option>').join('')+'</select></label>'+
 flowBtn('Show directory','cp-find-region')+
 '<p class="flow-hint">GPS is optional. Coordinates stay on this device. The website may download a regional postal file. Only open a police site when ready to leave CivicPost.</p></div></div>');
}
async function policeFind(action,val){
 const box=$('#police-result'),search=$('#police-search');
 if(!box||!search)return;
 const show=(html,done=false)=>{
  if(!box.isConnected)return;
  search.hidden=done;search.style.display=done?'none':'';
  box.innerHTML=html+(done?flowBtn('Change incident location','cp-find-reset'):'');
  box.focus({preventScroll:true});$('#flow-content').scrollTo(0,0);
 };
 const ticket=box.ticket=(box.ticket||0)+1;
 if(action==='reset'){policePlaces=[];show('');$('#incident-code').value='';$('#incident-region').value='';return;}
 if(action==='region'){
  const p=$('#incident-region').value;
  return p?show(policeRoutes(p,''),true):show('Choose a province or territory first.');
 }
 if(action==='confirm'){
  const place=policePlaces[Number(val)];
  if(place){show(policeRoutes(...place),true);policePlaces=[];}
  return;
 }
 if(action==='candidate')$('#incident-code').value=val;
 const valid=()=>box.isConnected&&box.ticket===ticket;
 policePlaces=[];
 try{
  if(action==='gps'){
   show('Finding nearby postal codes…');
   const codes=await CivicDeveloper.nearby();
   if(!valid())return;
   return show(codes.length?'<b>Choose a nearby postal code to check</b>'+codes.map(c=>simpleTile(c,'find-candidate',c)).join(''):'No postal point within 5 km. Enter a code or choose an area.');
  }
  const code=CivicPostal.normalize($('#incident-code').value);
  if(!CivicPostal.valid(code))return show('Enter a complete Canadian postal code or choose an area.');
  show('Checking the incident area…');
  const hit=await CivicOffline.lookup(code);
  if(!valid())return;
  const p=hit?.data.province;
  const places=[...new Map([...(hit?.offline?.cities||[]),hit?.data.city].filter(Boolean).map(c=>[E.norm(c),c])).values()];
  if(!policeRegions[p]||!places.length)return show('No clear match. Check the code or choose an area.');
  policePlaces=places.map(city=>[p,city]);
  show('<b>Confirm where it happened · '+esc(code)+'</b>'+places.map((city,i)=>simpleTile(city+', '+p,'find-confirm',i,'Check police options','pin')).join(''),true);
 }catch{
  if(valid())show('Lookup unavailable. Try a postal code or choose a province or territory.');
 }
}

function simpleBegin(id,title,levels,request){
 const issue=D.issues.find(x=>x.id===id);
 if(!issue)return toast('This topic is unavailable.');
 simple.pending={id,title,levels:levels||issue.levels,request:request||'What steps can your office take, and when can residents expect an update?'};
 if(locationValid()&&!flowMunicipalityPending())simpleContinue();
 else flowMove('start',{stage:0});
}
function simpleContinue(replaceDraft=false){
 const x=simple.pending;
 if(!x||!locationValid())return;
 if(flowMunicipalityPending()&&flow.municipalitySkipped!==flowMunicipalityKey())return flowMove('municipality');
 if((state.body||state.subject||state.concern)&&state.topic!==x.title&&!replaceDraft){
  modal('<h2>Start a new message?</h2><p>Unsaved edits to your current draft will be lost. Close to keep it.</p>'+flowBtn('Start new message','cp-replace',''));
  return;
 }
 if(state.topic!==x.title||state.issue!==x.id){
  invalidate();Object.assign(state,{issue:x.id,levels:[...x.levels],topic:x.title,request:x.request,concern:'',impact:'',body:'',subject:'',serviceDetail:'',draftContext:''});
 }
 simple.manual=false;persistLocation();go(2);
}
function simpleContacts(groups){
 const count=E.selectedContacts(state).length;
 const all=[...groups.main,...groups.additional],used=new Set();
 const row=c=>{
  used.add(c.id);
  return `<label class="contact-card cp-contact ${state.selected.includes(c.id)?'selected':''}"><span><b>${esc([c.name,c.role].filter(Boolean).join(' · '))}</b><small>${esc([c.district||c.jurisdiction,c.email].filter(Boolean).join(' · '))}</small></span><input type="checkbox" data-contact="${esc(c.id)}" ${state.selected.includes(c.id)?'checked':''}></label>`;
 };
 let html='';
 if(simple.manual){
  const member=D.provinces.find(p=>p.code===state.province)?.title||'provincial representative';
  html='<h3>Your local representatives</h3>';
  for(const [level,title,field] of [['municipal','Local councillor','ward'],['provincial','Your '+member,'provRiding'],['federal','Your MP','fedRiding']]){
   const matching=all.filter(c=>c.level===level&&!c.officeStaff&&!c.manualOnly&&
    (level==='municipal'?(/councill?or|alderman|conseill/i.test(c.role)&&(c.atLarge||state.ward&&E.norm(c.district)===E.norm(state.ward))):c.scope==='riding'||c.kind==='live'&&c.district));
   html+=matching.length?matching.map(row).join(''):simpleTile(title,'district',field,'Check your district or use the office directory.','pin');
  }
  html+='<h3>Other relevant offices</h3>';
 }
 const pool=all.filter(c=>!used.has(c.id));
 const primary=pool.filter((c,i)=>i<4||state.selected.includes(c.id));
 html+=primary.map(row).join('');
 if(simple.manual){
  const rest=pool.filter(c=>!used.has(c.id));
  html+=Object.entries(levelNames).map(([level,label])=>{
   const rows=rest.filter(c=>c.level===level);
   return rows.length?'<details class="cp-more"><summary>'+esc(label)+' ('+rows.length+')</summary>'+rows.map(row).join('')+'</details>':'';
  }).join('')+flowBtn('Search the directory','directory-choose','secondary');
 }
 if(!all.length)html+='<p>No matching email loaded yet. Check your districts or use the directory and official finders.</p>';
 if(!simple.manual)html+=flowBtn('Choose my own recipients','cp-manual','secondary');
 html+=flowBtn('Office details, To / Cc and all options','cp-details','text-button')+flowBtn('Change location','cp-location','text-button');
 if(groups.serviceRoutes.length)html+=flowBtn('Official service channels','service-links','text-button');
 return flowShell(simple.manual?'Choose recipients':'Suggested recipients',esc(state.city)+' · '+esc(state.topic||state.issue)+' · Check who should receive the email.',
 '<div class="choice-stack cp-list">'+html+'</div>',{next:count?'Create email ('+count+') →':'Write without recipients →',action:'cp-draft'});
}
function simpleAction(a,val){
 if(a.startsWith('find-'))return policeFind(a.slice(5),val);
 if(a==='replace'){$('#dialog').close();simpleContinue(true);return;}
 if(a==='quick'){showCampaign('ab-fscd');return;}
 if(a==='gps'){window.CivicDeveloper.locate();return;}
 if(a==='issues'){simple.query='';flowMove('simple-issues');}
 if(a==='campaigns')showCampaignList();
 if(a==='group'){
  simple.topic=Number(val);const [,id,items]=simpleTopics[simple.topic];
  if(items.length===1)simpleBegin(id,items[0]);else flowMove('simple-group');
 }
 if(a==='pick'){
  const [i,j]=val.split('-').map(Number),[,id,items]=simpleTopics[i];
  simpleBegin(id,items[j]);
 }
 if(['tax','hate','report'].includes(a))flowMove('simple-'+a);
 if(a==='tax-level'){
  const kind=['municipal property tax','provincial or territorial tax','federal tax'][+val];
  simpleBegin('tax','Halt '+kind+' increases',[['municipal','provincial','federal'][+val]],'Please oppose proposed '+kind+' increases in the next budget. Please explain the cost to households, what savings you have considered and how essential services will be protected.');
 }
 if(a==='prevent')simpleBegin('safety','Combat hate',['municipal','provincial','federal'],'Please work with community groups to prevent hate, improve reporting options and support people affected. What specific action will you take, and how will you report progress?');
 if(a==='manual'){
  simple.manual=true;
  state.levels=[...new Set([...state.levels,'municipal','provincial','federal'])];render();
 }
 if(a==='district'){flow.returnView='location-review';flowMove(val,{stage:0});}
 if(a==='location')flowMove('start',{stage:0});
 if(a==='details'){simple.active=false;flow.group='main';flowMove('recipients',{stage:2});}
 if(a==='draft'){
  if(!state.body&&!state.subject){
   Object.assign(state,E.draft(state));state.draftContext=[state.province,state.city,state.municipality||'',state.ward,state.issue].join('|');
  }
  editor='edit';flowMove('edit',{stage:3});
 }
}
document.addEventListener('input',e=>{
 if(e.target.id==='cp-query'){simple.query=e.target.value;$('#cp-results').innerHTML=simpleResults(simple.query);}
});
flow.view='simple-home';
if(location.hash==='#find-police'){
 flow.history.push({view:'simple-home',stage:0,page:0,group:'main',district:0});
 flow.view='simple-report';
}
simpleFrame();

document.body.classList.add('tap-flow');render();
