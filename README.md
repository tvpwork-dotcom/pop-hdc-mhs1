# ประชากรกลุ่มเป้าหมาย จังหวัดแม่ฮ่องสอน (HDC Type 1, 3)
เว็บ: https://person-hdc-mhs1.datamindsets.net

| โฟลเดอร์ | เนื้อหา |
|---|---|
| docs/ | หน้าเว็บสาธารณะ (GitHub Pages) และ data/population.json |
| gas/ | หลังบ้าน Google Apps Script (หน้า Admin, Google Sheet) |
| tools/ | สร้างข้อมูลตั้งต้นจาก Excel |

ห้ามนำไฟล์ Excel ต้นฉบับ หรือ token ขึ้น repo นี้

## 1. GitHub
1. https://github.com/new ชื่อ `pop-hdc-mhs1` แบบ Public ติ๊ก Add a README
2. Add file > Upload files แล้วลากทุกอย่างในโฟลเดอร์นี้ (docs, gas, tools, README.md) ขึ้นไป > Commit
3. Settings > Pages > Deploy from a branch > `main` / `/docs`
4. Custom domain = `person-hdc-mhs1.datamindsets.net` > Save

## 2. Cloudflare (โซน datamindsets.net)
DNS > Add record: Type `CNAME`, Name `person-hdc-mhs1`, Target `tvpwork-dotcom.github.io`, Proxy = **DNS only**
รอจน GitHub ออกใบรับรองแล้ว ติ๊ก **Enforce HTTPS**

## 3. Google Apps Script + Google Sheet
1. https://script.google.com > New project ตั้งชื่อ `pop-hdc-admin`
2. Project Settings > ติ๊ก Show "appsscript.json" แล้ววางเนื้อหา gas/appsscript.json
3. สร้างไฟล์ `Code.gs` และไฟล์ HTML ชื่อ `Admin`, `Parse` แล้ววางเนื้อหาจากโฟลเดอร์ gas/
4. เลือกฟังก์ชัน `setupSystem` > Run > อนุญาตสิทธิ์ (ระบบสร้าง Google Sheet ชื่อ `ประชากรเป้าหมาย_แม่ฮ่องสอน_DATA`)
5. GitHub > Settings > Developer settings > Fine-grained tokens: เลือกเฉพาะ repo `pop-hdc-mhs1`, สิทธิ์ Contents: Read and write
6. Project Settings > Script properties > เพิ่ม `GITHUB_TOKEN` = token จากข้อ 5 (ใส่ที่นี่ที่เดียว)
7. Deploy > New deployment > Web app (Execute as: Me, Access: Only myself) เปิดลิงก์ = หน้า Admin

## 4. นำเข้าข้อมูลรายเดือน
หน้า Admin > เลือกเดือน/ปี > เลือกไฟล์ Excel > ตรวจยอด > บันทึกเป็นชุดรอเผยแพร่ > เผยแพร่
- **ครั้งแรกให้นำเข้าไฟล์ พ.ย. 2569 หนึ่งครั้ง** เพื่อให้ Google Sheet มีข้อมูล
- เดือนเดิมที่เผยแพร่ซ้ำจะถูกแทนที่ เดือนใหม่จะเพิ่มในกราฟแนวโน้ม (เก็บสูงสุด 24 รอบ)
- ย้อนกลับ: กด "เผยแพร่ชุดนี้อีกครั้ง" ที่ชุดเก่าของเดือนนั้น
- คอลัมน์ที่ต้องมี: amp_code, amp_name, tmb_code, tmb_name, hospcode, hospname, age_year, pop_type1, pop_type3, pop_total, data_date
- คอลัมน์เพศ (ต้องมีครบทั้ง 4): pop_type1_male, pop_type1_female, pop_type3_male, pop_type3_female · ไฟล์แบบเดิมที่ไม่มีเพศยังนำเข้าได้ แต่รอบนั้นแสดงแบบรวมเพศ
- ดาวน์โหลดไฟล์ template ได้จากปุ่มในหน้า Admin

## ผู้ดูแลเพิ่มเติม
ค่าเริ่มต้นมีเฉพาะเจ้าของสคริปต์ หากจะเพิ่มคนอื่นในองค์กรเดียวกัน ให้เพิ่มอีเมลใน Script property `ADMIN_EMAILS`
และเปลี่ยน Access ของ deployment ให้บัญชีนั้นเข้าได้
