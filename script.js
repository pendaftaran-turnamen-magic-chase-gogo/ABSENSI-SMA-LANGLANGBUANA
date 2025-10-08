document.addEventListener("DOMContentLoaded", function () {

  // ----- CONFIG: paste your real keys here -----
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

  // Telegram placeholders
  const BOT_TOKEN = "7635408983:AAHrM9l9mXMYMrX6K6IP_my1tR-gHCmADBM";
  const CHAT_ID  = "-1002406787864";

  // DOM helpers
  const E = id => document.getElementById(id);
  const nowWIB = () => new Date().toLocaleString('en-GB',{timeZone:'Asia/Jakarta'});

  // default lists (fallback)
  const defaultNames = {
    X: [],
    XI: [],
    XII: [
      "Ahmad Ofilluloh","Arya Arsal Assalam","Ayu Destanty Kusuma Dewi","Dara Yuliana",
      "Ebikael Fikanon","Galih Ilyasa","Muhamad Saeful Fallah","Nazhif Nur Rizal",
      "Pachril Purnama Jeniardi","Rahayu Agustian","Ratih Hermawati","Raysha Heriyana",
      "Revina Putri","Rizky Saputra","Rosa Andriani","Salma Nurraisha","Serli Oktaviani",
      "Siva Aviandini","Teten Mahmud","Triawan Pujiono","Zahra Salsabilah","Rizky Syahputra"
    ]
  };

  // state
  let selectedKelas = null;
  let selectedNama = null;
  let selectedKet = null;

  // info text
  function info(text){ E('info').textContent = text; }

  // clock
  E('datetime').textContent = nowWIB();
  setInterval(()=> E('datetime').textContent = nowWIB(), 1000);

  // load title if present
  db.ref('/meta/title').once('value').then(snap => {
    if(snap.exists()) E('titleText').textContent = snap.val();
  }).catch(()=>{});

  // popup builder (scrollable)
  function showPopup(title, items, onSelect){
    E('popupTitle').textContent = title;
    const content = E('popupContent');
    content.innerHTML = '';
    // Show a maximum visible area ~5 items; CSS handles scrolling
    items.forEach(it=>{
      const b = document.createElement('button');
      b.className = 'small-list-item';
      b.textContent = it;
      b.onclick = () => { onSelect(it); E('popupOverlay').classList.add('hidden'); };
      content.appendChild(b);
    });
    E('popupOverlay').classList.remove('hidden');
  }
  E('popupClose').addEventListener('click', ()=> E('popupOverlay').classList.add('hidden'));

  // get set of names that have last_absen within hours (default 24)
  async function getRecentlyAbsentedNames(hours=24){
    const snap = await db.ref('/last_absen').once('value');
    const res = new Set();
    const now = Date.now();
    snap.forEach(child => {
      const v = child.val();
      if(v && v.timestamp && (now - v.timestamp <= hours*3600*1000)) {
        if(v.name) res.add(v.name);
      }
    });
    return res;
  }

  // KELAS btn
  E('kelasBtn').addEventListener('click', ()=> {
    showPopup('Pilih Kelas', ['X','XI','XII'], v=>{
      selectedKelas = v;
      info('Kelas: '+v);
    });
  });

  // NAMA btn
  E('namaBtn').addEventListener('click', async ()=> {
    if(!selectedKelas){ alert('Pilih kelas dulu'); return; }
    const snap = await db.ref('/names/'+selectedKelas).once('value').catch(()=>null);
    let list = snap && snap.exists() ? Object.values(snap.val()) : (defaultNames[selectedKelas] || []);
    if(!Array.isArray(list)) list = [];
    // filter recently absented
    const blocked = await getRecentlyAbsentedNames(24);
    list = list.filter(n => !blocked.has(n));
    if(list.length === 0){
      alert('Semua nama sudah absen 24 jam terakhir atau daftar belum ada.');
      return;
    }
    showPopup('Pilih Nama (scrollable)', list, v=>{
      selectedNama = v;
      info('Nama: '+v);
    });
  });

  // KETERANGAN btn
  E('ketBtn').addEventListener('click', ()=> {
    showPopup('Pilih Keterangan', ['Hadir','Izin','Sakit','Alfa'], v=>{
      selectedKet = v;
      info('Keterangan: '+v);
    });
  });

  // Submit (KIRIM)
  E('kirimBtn').addEventListener('click', async ()=> {
    if(!selectedKelas || !selectedNama || !selectedKet){
      alert('Lengkapi Kelas, Nama, dan Keterangan sebelum mengirim.');
      return;
    }
    info('Mengirim...');
    const pesan = (E('pesan').value || '').trim();
    const file = E('bukti').files[0];
    const waktu = nowWIB();
    const attendance = {
      class: selectedKelas,
      name: selectedNama,
      ket: selectedKet,
      pesan,
      waktu_wib: waktu,
      timestamp: Date.now(),
      fileURL: null,
      telegram: null
    };

    try {
      // upload file if exists
      if(file){
        const path = `uploads/${Date.now()}_${file.name}`;
        const ref = storage.ref(path);
        await ref.put(file);
        attendance.fileURL = await ref.getDownloadURL();
      }

      // try send to Telegram (attempt photo if file present)
      try {
        if(attendance.fileURL && file){
          // try send photo with file object (may be blocked by CORS)
          const fd = new FormData();
          fd.append('chat_id', CHAT_ID);
          const caption = `Nama: ${attendance.name}\nKelas: ${attendance.class}\nKeterangan: ${attendance.ket}\nWaktu: ${attendance.waktu_wib}${attendance.pesan ? '\nPesan: ' + attendance.pesan : ''}`;
          fd.append('caption', caption);
          fd.append('photo', file);
          const resp = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`, { method: 'POST', body: fd });
          const j = await resp.json();
          if(j && j.ok) attendance.telegram = { chat_id: j.result.chat.id, message_id: j.result.message_id, raw: j.result };
          else throw new Error('Telegram sendPhoto failed');
        } else {
          // send text
          const text = `Nama: ${attendance.name}\nKelas: ${attendance.class}\nKeterangan: ${attendance.ket}\nWaktu: ${attendance.waktu_wib}${attendance.pesan ? '\nPesan: ' + attendance.pesan : ''}`;
          const resp = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: CHAT_ID, text })
          });
          const j = await resp.json();
          if(j && j.ok) attendance.telegram = { chat_id: j.result.chat.id, message_id: j.result.message_id, raw: j.result };
          else throw new Error('Telegram sendMessage failed');
        }
      } catch (tgErr) {
        console.warn('Telegram send error (caught):', tgErr);
        // fallback: if we have fileURL, at least send a plain message with file link (best effort)
        try {
          const fallbackText = `Nama: ${attendance.name}\nKelas: ${attendance.class}\nKeterangan: ${attendance.ket}\nWaktu: ${attendance.waktu_wib}\n(attachment available) ${attendance.fileURL || ''}`;
          await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: CHAT_ID, text: fallbackText })
          });
        } catch(_) { /* ignore */ }
        attendance.telegram = { error: String(tgErr) };
      }

      // save attendance to DB
      const pushRef = await db.ref('/attendance').push(attendance);

      // save last_absen so that name is locked for 24h
      await db.ref('/last_absen/' + encodeURIComponent(selectedNama)).set({ timestamp: Date.now(), name: selectedNama });

      info('Absensi terkirim. Terima kasih!');
      // reset state
      selectedKelas = selectedNama = selectedKet = null;
      E('pesan').value = '';
      E('bukti').value = '';
    } catch (err) {
      console.error(err);
      info('Gagal mengirim: ' + (err.message || err));
    }
  });

}); // DOMContentLoaded end