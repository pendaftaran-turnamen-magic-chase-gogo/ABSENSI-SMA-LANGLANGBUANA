document.addEventListener("DOMContentLoaded", function () {

  // ----- CONFIG: paste API key here too -----
  const firebaseConfig = {
    apiKey: "AIzaSyBBwcFs1uto_HEgSf0RLFOYgd53ivdPQVs",
    authDomain: "injector-vip-d053d.firebaseapp.com",
    databaseURL: "https://injector-vip-d053d-default-rtdb.firebaseio.com",
    projectId: "injector-vip-d053d",
    storageBucket: "injector-vip-d053d.firebasestorage.app",
    messagingSenderId: "927328400639",
    appId: "1:927328400639:android:23a585b2dd456cb1c208ca"
  };
  firebase.initializeApp(firebaseConfig);
  const db = firebase.database();
  const storage = firebase.storage();

  const E = id => document.getElementById(id);

  const defaultUser = 'Admin123';
  const defaultPass = 'Arshal5445';

  // login
  E('loginBtn').addEventListener('click', async () => {
    const u = (E('adminUser').value || '').trim();
    const p = (E('adminPass').value || '').trim();
    if(!u || !p){ alert('Masukkan username & password'); return; }
    let ok = (u === defaultUser && p === defaultPass);
    // check DB
    const snap = await db.ref('/admins').once('value');
    snap.forEach(child => {
      const v = child.val();
      if(v && v.username === u && v.password === p) ok = true;
    });
    if(!ok){ alert('Login gagal'); return; }

    // show admin panel
    E('loginBox').classList.add('hidden');
    E('panel').classList.remove('hidden');

    // load meta title into input
    const t = await db.ref('/meta/title').once('value');
    if(t.exists()) E('titleInput').value = t.val();

    loadHistory();
  });

  // logout
  E('logoutBtn').addEventListener('click', ()=> {
    E('panel').classList.add('hidden');
    E('loginBox').classList.remove('hidden');
  });

  // save title
  E('saveTitleBtn').addEventListener('click', async () => {
    const v = (E('titleInput').value || '').trim();
    if(!v) return alert('Isi judul');
    await db.ref('/meta/title').set(v);
    E('titleText').textContent = v;
    alert('Judul disimpan');
  });

  // add name
  E('addName').addEventListener('click', async ()=> {
    const kelas = (E('newKelas').value || '').trim();
    const nama  = (E('newNama').value || '').trim();
    if(!kelas || !nama) return alert('Isi kelas & nama');
    await db.ref(`/names/${kelas}`).push(nama);
    E('newKelas').value=''; E('newNama').value='';
    alert('Nama ditambahkan');
  });

  // add admin
  E('addAdmin').addEventListener('click', async ()=> {
    const u = (E('newAdminUser').value || '').trim();
    const p = (E('newAdminPass').value || '').trim();
    if(!u || !p) return alert('Isi username & password');
    await db.ref('/admins').push({ username: u, password: p });
    E('newAdminUser').value=''; E('newAdminPass').value='';
    alert('Admin ditambahkan');
  });

  // reset data (attendance & last_absen)
  E('resetBtn').addEventListener('click', async ()=> {
    if(!confirm('Yakin hapus semua data absen & lock 24 jam?')) return;
    await db.ref('/attendance').remove();
    await db.ref('/last_absen').remove();
    alert('Data absensi direset');
    loadHistory();
  });

  // load history
  async function loadHistory(){
    const tbody = document.querySelector('#history tbody');
    tbody.innerHTML = '';
    const snap = await db.ref('/attendance').orderByChild('timestamp').once('value');
    const rows = [];
    snap.forEach(child => {
      rows.push(child.val());
    });
    // sort desc
    rows.sort((a,b)=> (b.timestamp||0) - (a.timestamp||0));
    rows.forEach(r => {
      const tr = document.createElement('tr');
      const tdK = document.createElement('td'); tdK.textContent = r.class || '-';
      const tdN = document.createElement('td'); tdN.textContent = r.name || '-';
      const tdW = document.createElement('td'); tdW.textContent = r.waktu_wib || '-';
      const tdT = document.createElement('td'); tdT.textContent = r.ket || '-';
      const tdA = document.createElement('td');
      const btn = document.createElement('button'); btn.className='btn small'; btn.textContent='Lihat File';
      btn.onclick = () => {
        // try Telegram message link first
        if(r.telegram && r.telegram.message_id && r.telegram.chat_id){
          const chatId = String(r.telegram.chat_id || '');
          if(chatId.startsWith('-100')){
            const internal = chatId.replace('-100','');
            const link = `https://t.me/c/${internal}/${r.telegram.message_id}`;
            window.open(link, '_blank'); return;
          } else if(r.telegram.raw && r.telegram.raw.chat && r.telegram.raw.chat.username){
            const uname = r.telegram.raw.chat.username;
            window.open(`https://t.me/${uname}/${r.telegram.message_id}`, '_blank'); return;
          }
        }
        // fallback open fileURL
        if(r.fileURL) window.open(r.fileURL, '_blank');
        else alert('Tidak ada file / pesan Telegram untuk entri ini.');
      };
      tdA.appendChild(btn);
      tr.appendChild(tdK); tr.appendChild(tdN); tr.appendChild(tdW); tr.appendChild(tdT); tr.appendChild(tdA);
      tbody.appendChild(tr);
    });
  }

}); // DOMContentLoaded end