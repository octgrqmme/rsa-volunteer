# เว็บจัดการค่ายอาสา

โครงสร้างเว็บใน public และ server.mjs ใช้ SQLite สำหรับทดลองในเครื่อง มีโมดูลวางแผน คำนวณงบ โอนงบ เทียบรายการจ่าย สร้างเล่มโครงการและเล่มสรุป พร้อมตัวเชื่อมต่อ Supabase และข้อมูลอากาศ

## เริ่มใช้งาน

ใช้ Node.js 24 ขึ้นไป และ Python 3 ในสภาพแวดล้อมแยก

```sh
python3 -m pip install -r requirements.txt
npm ci
npm run build
npm test
npm start
```

เปิด http://127.0.0.1:4317 โหมดนี้สำหรับเครื่องส่วนตัวเท่านั้น ข้อมูลตั้งต้นว่าง ชื่อค่าย วันจัดงาน และสถานที่ในแม่แบบปรับได้ใน public/proposal.js และ public/weather.js

- สร้าง Word ผ่าน book-export.mjs และ lib/proposal-studio การแปลง PDF ต้องมี LibreOffice และฟอนต์ไทยที่เครื่อง รองรับไฟล์ THSarabunPSK ใน public/fonts หากมีสิทธิ์ใช้งาน
- build-data.mjs สร้างไฟล์เปล่าเฉพาะที่ยังไม่มีใน data ใส่ข้อมูล Notion ใน notion-snapshot.json ก่อนสร้างฐานข้อมูลครั้งแรก ดูการแปลงคอลัมน์ใน initialState
- scripts/extract-project-document.py รับพาธ DOCX ตามโครงแม่แบบเดิม ต้องติดตั้ง python-docx เพิ่ม ผลลัพธ์อาจมีข้อมูลส่วนบุคคล ให้เก็บในเครื่องเท่านั้น
- scripts/prepare_budget_sheet.py รับไฟล์ XLSX ตามผังเดิม 6 หมวด 76 รายการ ตั้ง BUDGET_SECTION_TOTALS เป็น JSON array ของยอดตรวจทานแต่ละหมวดตามลำดับ SECTIONS และเลือกตั้ง BUDGET_SHEET_URL ได้ ตรวจ SQL preview ก่อนนำเข้า
- หมวดบิลและวงเงินเริ่มต้นว่าง กำหนดใน public/bill-groups.js หรือโหลดหมวดจากฐานข้อมูล

## การเชื่อมต่อภายนอก

ไฟล์ใน supabase เป็นตัวอย่างโครงสร้างและกฎสิทธิ์สำหรับปรับใช้แยกกัน ก่อนใช้งานให้แทนที่ NULL::text /* OWNER_EMAIL */ ด้วยค่าอีเมลที่ยืนยันแล้วในสำเนา SQL นอก Git ตั้ง RSA46_SUPABASE_URL และ RSA46_SUPABASE_PUBLISHABLE_KEY ในสภาพแวดล้อมของ API และแก้ project.invalid ใน CSP ให้ตรงกับโฮสต์ของโครงการ โหมด local อ่าน runtime/cloud-config.json หากมี

ห้ามนำไฟล์ตั้งค่า บัญชีผู้ใช้ ข้อมูลนำเข้า ฐานข้อมูล เอกสารจริง ตราประทับ ลายเซ็น หรือ SQL ที่สร้างจากข้อมูลจริงเข้า Git
