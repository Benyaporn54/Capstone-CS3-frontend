# ติดตั้ง GitHub self-hosted runner บน VM (Frontend)

Runner คือโปรแกรมของ GitHub Actions ที่รันบน VM และ **เชื่อมต่อออกไปหา GitHub เอง** จึงไม่ต้องเปิด port เข้า VM
repo อยู่ใต้ account ส่วนตัว จึงต้องลง runner **แยก 1 ตัวต่อ 1 repo** (BE หนึ่งตัว, FE หนึ่งตัว)

## สิ่งที่ต้องมี

- VM Linux x64 ที่มี Docker + Docker Compose plugin + `curl`
- VM ออกเน็ตได้ (HTTPS 443) ไปที่ `github.com`, `api.github.com`, `*.actions.githubusercontent.com`, `ghcr.io`, `pkg-containers.githubusercontent.com`
- สิทธิ์ `sudo` บน VM และสิทธิ์ Admin ของ repo นี้

## ขั้นตอน

1. **สร้าง user เฉพาะ runner (ไม่ใช่ root)** บน VM

   ```bash
   sudo useradd -m -s /bin/bash gh-runner-fe
   sudo usermod -aG docker gh-runner-fe
   ```

   > ⚠️ user ที่อยู่ในกลุ่ม `docker` มีสิทธิ์เทียบเท่า root บน VM ห้ามใช้ runner ตัวนี้กับ repo อื่น

2. **ให้ user อ่านโฟลเดอร์ compose ได้** (`docker compose` ต้องอ่าน `docker-compose.yml` และ `.env`)

   ```bash
   sudo setfacl -R -m u:gh-runner-fe:rX /opt/planit
   ```

3. **ขอ token ใน GitHub:** repo นี้ → Settings → Actions → Runners → **New self-hosted runner** → Linux, x64
   หน้านั้นจะแสดงคำสั่งดาวน์โหลดและ `config.sh` พร้อม token (token ใช้ได้ประมาณ 1 ชั่วโมง ห้ามแชร์ในแชท)

4. **ติดตั้งในนาม user ของ runner**

   ```bash
   sudo -iu gh-runner-fe
   mkdir actions-runner && cd actions-runner
   # วางคำสั่ง curl + tar จากหน้า GitHub ในขั้นที่ 3 ตรงนี้
   ./config.sh --url https://github.com/Benyaporn54/Capstone-CS3-frontend \
     --token <TOKEN_จากหน้า_GitHub> \
     --name planit-vm-frontend --labels planit-frontend --unattended
   exit
   ```

   label `planit-frontend` ต้องตรงกับ `runs-on` ใน `.github/workflows/deploy.yml`

5. **รันเป็น service** (เปิดเองหลัง reboot)

   ```bash
   cd /home/gh-runner-fe/actions-runner
   sudo ./svc.sh install gh-runner-fe
   sudo ./svc.sh start
   sudo ./svc.sh status
   ```

6. **ตรวจ:** Settings → Actions → Runners ต้องเห็น `planit-vm-frontend` สถานะ **Idle**

## ทดสอบ deploy ครั้งแรก

Actions → "Frontend Deploy" → Run workflow (branch `main`, เว้น tag ว่าง) → กด Approve ที่ `production` → ดู log ขั้น "Deploy on VM"

## ถอนการติดตั้ง

```bash
cd /home/gh-runner-fe/actions-runner
sudo ./svc.sh stop && sudo ./svc.sh uninstall
sudo -u gh-runner-fe ./config.sh remove --token <TOKEN_จากหน้า_Runners>
```

อ้างอิง: [Adding self-hosted runners](https://docs.github.com/en/actions/hosting-your-own-runners/managing-self-hosted-runners/adding-self-hosted-runners) · [Run the runner as a service](https://docs.github.com/en/actions/hosting-your-own-runners/managing-self-hosted-runners/configuring-the-self-hosted-runner-application-as-a-service) · [Labels](https://docs.github.com/en/actions/hosting-your-own-runners/managing-self-hosted-runners/using-labels-with-self-hosted-runners) · [Communication requirements](https://docs.github.com/en/actions/hosting-your-own-runners/managing-self-hosted-runners/about-self-hosted-runners#communication-between-self-hosted-runners-and-github)
