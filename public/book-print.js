const token = location.hash.slice(1);
const status = document.querySelector('#print-status');
const printButton = document.querySelector('#print-pdf');
const pages = document.querySelector('#book-pages');
document.querySelector('#close-preview').addEventListener('click', () => window.close());
printButton.addEventListener('click', () => window.print());

if (!/^[a-f0-9-]{36}$/.test(token) || !window.opener || typeof BroadcastChannel === 'undefined') {
  status.textContent = 'กรุณาเปิดตัวอย่าง PDF จากหน้าเล่มโครงการหลังเข้าสู่ระบบ';
} else {
  const channel = new BroadcastChannel(`rsa46-book-print-${token}`);
  channel.onmessage = async event => {
    if (event.data?.type === 'error') {
      status.textContent = event.data.message || 'เตรียมเอกสารไม่สำเร็จ';
      return;
    }
    if (event.data?.type !== 'docx' || !(event.data.bytes instanceof ArrayBuffer)) return;
    try {
      status.textContent = 'กำลังจัดหน้าตัวอย่าง…';
      const prepared=await RsaBookPagination.prepare(event.data.bytes);
      await docx.renderAsync(prepared.bytes, pages, null, {
        breakPages: true,
        ignoreWidth: false,
        ignoreHeight: false,
        ignoreFonts: false,
        renderHeaders: true,
        renderFooters: true
      });
      await RsaBookPagination.ready(pages);
      const pageCount=RsaBookPagination.paginate(pages,prepared.tableHeaders);
      printButton.disabled = false;
      status.textContent = `จัดครบ ${pageCount} หน้า A4 แล้ว · เลือกกระดาษ A4 ขนาด 100% และปิดหัว/ท้ายกระดาษของเบราว์เซอร์ก่อนบันทึก PDF`;
      channel.postMessage({type:'rendered'});
    } catch(error) {
      status.textContent = error.message||'จัดหน้าเล่มไม่สำเร็จ กรุณาลองเปิดตัวอย่างใหม่';
    }
  };
  channel.postMessage({type:'ready'});
  window.addEventListener('pagehide', () => channel.close(), {once:true});
}
