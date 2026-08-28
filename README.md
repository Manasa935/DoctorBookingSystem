# Health Connect Appointment Hub

An industry-oriented healthcare appointment management system built with **HTML, CSS, JavaScript, Node.js, Express.js, MySQL and Nodemailer**.

## Functional modules

### Patient portal
- Patient registration and login
- BCrypt password hashing and JWT authentication
- Hospital and city/department search
- Hospital details and doctor profiles
- Future-date appointment slot selection
- Appointment summary and booking
- Database transaction + row locking to prevent double booking
- My Appointments dashboard
- Appointment cancellation and slot release
- Cancellation email
- Patient profile update and password change

### Admin portal
- Admin-only authentication
- Dashboard statistics
- Add hospitals
- Add departments
- Add doctors using hospital/department dropdowns (no manual IDs)
- Create doctor schedules using doctor dropdowns
- Generate appointment slots for schedule dates
- View appointments
- Cancel appointments and release slots
- Activate/deactivate doctors

## Technology architecture

Browser → Express REST APIs → MySQL

Nodemailer is used for transactional email confirmation/cancellation. Environment variables are stored in `backend/.env` and are never committed to Git.

## Setup

1. Install Node.js and MySQL.
2. Open MySQL Workbench and execute `database/schema.sql`.
3. Copy `backend/.env.example` to `backend/.env`.
4. Add your local MySQL credentials and SMTP/Gmail App Password.
5. From the `backend` directory run:

```bash
npm install
npm run seed
npm start
```

6. Open `http://localhost:5000`.

### Development admin account

```text
Email: admin@healthconnect.local
Password: Admin@123
```

Change this password before any real deployment.

## Seed data

The project includes a Hyderabad-focused hospital development dataset with source/provenance documentation. Doctor records are explicitly synthetic development records unless replaced with appropriately licensed data.

## GitHub safety

Never commit:

```text
.env
node_modules/
```

The included `.gitignore` protects these files.

## Suggested interview explanation

The system follows the workflow:

Patient → Hospital → Department → Doctor → Schedule → Available Slot → Appointment → Email confirmation.

Appointment booking is protected by a database transaction and `SELECT ... FOR UPDATE`, while a unique constraint on `(doctor_id, slot_date, start_time)` provides an additional database-level safeguard against duplicate slots.
