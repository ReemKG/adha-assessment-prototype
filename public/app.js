const API_BASE = 'https://adha-assessment-prototype.onrender.com';
const API = (path, opts={}) => fetch(API_BASE + path, opts).then(r=>r.json()).catch(e=>{console.error(e); throw e});

// Home buttons
const participantBtn = document.getElementById('participantBtn');
const adminBtn = document.getElementById('adminBtn');
const participantView = document.getElementById('participantView');
const adminView = document.getElementById('adminView');
const mainHome = document.querySelector('.home');

participantBtn.onclick = () => {
  mainHome.classList.add('hidden');
  participantView.classList.remove('hidden');
  initParticipantView();
}
adminBtn.onclick = () => {
  mainHome.classList.add('hidden');
  adminView.classList.remove('hidden');
}

// Participant flow
let tasks = [];
let currentParticipant = null;
let currentStep = 0;

async function initParticipantView(){
  tasks = await API('/api/tasks');
  renderTaskTabs();
  renderStartForm();
}

function renderTaskTabs(){
  const tabs = document.getElementById('taskTabs');
  tabs.innerHTML = '';
  tasks.forEach((t,i)=>{
    const d = document.createElement('div');
    d.className = 'tab';
    d.innerText = `${t.title} (${t.duration_minutes}m)`;
    d.onclick = ()=> openTask(i);
    tabs.appendChild(d);
  });
}

function renderStartForm(){
  const area = document.getElementById('taskArea');
  area.innerHTML = `
    <div style="max-width:600px">
      <h3>Start assessment</h3>
      <p>Please enter your name and email to begin the assessment.</p>
      <label>Name: <input id="startName" type="text" /></label><br/>
      <label style="margin-top:8px">Email: <input id="startEmail" type="email" /></label><br/>
      <div style="margin-top:10px">
        <button id="startBtn">Start</button>
      </div>
    </div>
  `;
  document.getElementById('startBtn').onclick = createParticipantFromForm;
}

async function createParticipantFromForm(){
  const name = document.getElementById('startName').value.trim();
  const email = document.getElementById('startEmail').value.trim();
  if (!name || !email) return alert('Please enter name and email');
  const p = await API('/api/participants', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({name, email})});
  currentParticipant = p;
  document.getElementById('participantInfo').innerText = `Participant: ${p.name} (id: ${p.id})`;
  openTask(0);
}

function openTask(index){
  currentStep = index;
  const tabs = document.querySelectorAll('.tab');
  tabs.forEach((el,i)=> el.classList.toggle('active', i===index));
  const t = tasks[index];
  const area = document.getElementById('taskArea');
  area.innerHTML = `
    <div class="left">
      <h3>${t.title}</h3>
      <p>${t.description}</p>
      <p><strong>Duration:</strong> ${t.duration_minutes} minutes</p>
    </div>
    <div class="right">
      <textarea id="response"></textarea>
      <div style="margin-top:8px">
        <button id="saveBtn">Save draft</button>
        <button id="submitBtn">Submit Task</button>
      </div>
    </div>
  `;
  document.getElementById('saveBtn').onclick = saveDraft;
  document.getElementById('submitBtn').onclick = submitTask;
}

async function saveDraft(){
  const text = document.getElementById('response').value;
  await API(`/api/participants/${currentParticipant.id}/tasks/${tasks[currentStep].id}/artifact`, {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({draft:text, submit:false})});
  alert('Draft saved');
}
async function submitTask(){
  const text = document.getElementById('response').value;
  await API(`/api/participants/${currentParticipant.id}/tasks/${tasks[currentStep].id}/artifact`, {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({draft:text, submit:true})});
  alert('Task submitted');
  if (currentStep < tasks.length -1) openTask(currentStep+1);
}

// Admin flow
const adminLogin = document.getElementById('adminLogin');
adminLogin.onclick = ()=>{
  const pwd = document.getElementById('adminPwd').value;
  if (pwd === 'admin-demo'){
    document.getElementById('adminContent').classList.remove('hidden');
    loadParticipants();
  } else alert('Wrong password');
}

async function loadParticipants(){
  const parts = await API('/api/participants');
  const table = document.getElementById('participantsTable');
  table.innerHTML = '<thead><tr><th>Name</th><th>Email</th><th>Placement</th><th>Scored</th><th>Action</th></tr></thead>';
  const tbody = document.createElement('tbody');
  parts.forEach(p=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${p.name}</td><td>${p.email}</td><td>${p.placement_score ?? '-'}</td><td>${p.scored ? 'Yes':'No'}</td><td><button data-id='${p.id}' class='viewBtn'>View</button></td>`;
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  document.querySelectorAll('.viewBtn').forEach(b=> b.onclick = (e)=> viewParticipant(e.target.dataset.id));
}

async function viewParticipant(id){
  const dst = document.getElementById('participantDetails');
  dst.innerHTML = '<h3>Loading artifacts...</h3>';
  const arts = await API(`/api/participants/${id}/artifacts`);
  dst.innerHTML = `<h3>Artifacts for participant ${id}</h3>` + arts.map(a=>`<div style="border:1px solid #ddd;padding:8px;margin-bottom:8px"><b>Task:</b> ${a.task_id} <br/><b>Submitted:</b> ${a.submitted ? 'Yes' : 'No'} <div style="white-space:pre-wrap;margin-top:6px">${a.draft}</div></div>`).join('') + renderRubricForm(id);
  document.getElementById('rubricSave').onclick = ()=> saveRubric(id);
}

function renderRubricForm(pid){
  return `
    <div style="border:1px solid #ccc;padding:10px">
      <h4>Enter rubric scores for a task (0-100)</h4>
      <label>Task ID: <input id="rubricTaskId" type="number" value="1"/></label>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:6px">
        <label>Domain1 <input id="d1" type="number" min="0" max="100" value="50"/></label>
        <label>Domain2 <input id="d2" type="number" min="0" max="100" value="50"/></label>
        <label>Domain3 <input id="d3" type="number" min="0" max="100" value="50"/></label>
        <label>Domain4 <input id="d4" type="number" min="0" max="100" value="50"/></label>
        <label>Domain5 <input id="d5" type="number" min="0" max="100" value="50"/></label>
        <label>Domain6 <input id="d6" type="number" min="0" max="100" value="50"/></label>
      </div>
      <div style="margin-top:8px"><button id="rubricSave">Save rubric</button></div>
    </div>
  `;
}

async function saveRubric(pid){
  const tid = document.getElementById('rubricTaskId').value;
  const d = {
    domain1: Number(document.getElementById('d1').value),
    domain2: Number(document.getElementById('d2').value),
    domain3: Number(document.getElementById('d3').value),
    domain4: Number(document.getElementById('d4').value),
    domain5: Number(document.getElementById('d5').value),
    domain6: Number(document.getElementById('d6').value)
  };
  const res = await API(`/api/participants/${pid}/tasks/${tid}/rubric`, {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(d)});
  alert('Rubric saved. Placement score: ' + res.placement_score);
  loadParticipants();
}
