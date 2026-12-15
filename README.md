# Group Assignment - BIC3254 Web Programming

# Group Assignment - BIC3254 Web Programming

# UCSI_Safety_Road
A campus road safety platform where users report road damage with photos and map locations, the community upvotes and discusses issues to raise awareness, and the facility team assigns contractors and tracks each repair until it's resolved.

## Setup
### 1. Copy the project
Copy the `UCSI_Road_Safety` folder into:
```
C:\xampp\htdocs\
```
Keep the folder name exactly as `UCSI_Road_Safety`; it is part of the website address.

### 2. Start XAMPP
Open the **XAMPP Control Panel** and click **Start** for **Apache** and **MySQL**.

### 3. Import the database
1. Open http://localhost/phpmyadmin
2. Click **Import** → **Choose File** → select `database/ucsi_safety_road.sql` → **Go**
3. The script creates the `ucsi_safety_road` database with 8 tables and sample data.

### 4. Check the database settings (only if needed)
The default XAMPP settings are already in `config/db_config.php`:

### 5. Check the connection
Open http://localhost/UCSI_Road_Safety/check_connection.php
– it should show that the connection is successful.

### 6. Open the system
Open http://localhost/UCSI_Road_Safety/ – you will be taken to the login page.

---

## Sample Accounts

| Role  | Email                       | Password                  |
|-------|-----------------------------|---------------------------|
| Admin | admin@ucsiuniversity.edu.my | `ucsiADMIN#123`           |
| User  | john@ucsiuniversity.edu.my  | `ucsiJOHN#123`            |
| User  | mary@ucsiuniversity.edu.my  | `ucsiMARY#123`            |

---

## Folder Structure
```
UCSI_Road_Safety/
├── index.html              Entry point (sends users to login or their portal)
├── login.html              Login page
├── register.html           Registration page
├── check_connection.php    Database connection check
├── admin/                  Admin portal pages
├── user/                   User portal page
├── api/                    PHP files called by the pages (login, reports, forum, admin actions)
├── includes/               Shared PHP (session, access control, validation, helpers)
├── config/                 Database settings
├── database/               SQL file
└── assets/
    ├── css/                common.css (shared colours) + page styles
    ├── js/                 Page scripts and form validation
    ├── geojson/            UCSI campus boundary for the map
    └── uploads/            Photos uploaded by users and admins
```

`config/`, `includes/` and `database/` are blocked from the browser by `.htaccess`.

## Setup
### 1. Copy the project
Copy the `UCSI_Road_Safety` folder into:
```
C:\xampp\htdocs\
```
Keep the folder name exactly as `UCSI_Road_Safety`; it is part of the website address.

### 2. Start XAMPP
Open the **XAMPP Control Panel** and click **Start** for **Apache** and **MySQL**.

### 3. Import the database
1. Open http://localhost/phpmyadmin
2. Click **Import** → **Choose File** → select `database/ucsi_safety_road.sql` → **Go**
3. The script creates the `ucsi_safety_road` database with 8 tables and sample data.

### 4. Check the database settings (only if needed)
The default XAMPP settings are already in `config/db_config.php`:

### 5. Check the connection
Open http://localhost/UCSI_Road_Safety/check_connection.php
– it should show that the connection is successful.

### 6. Open the system
Open http://localhost/UCSI_Road_Safety/ – you will be taken to the login page.

---

## Sample Accounts

| Role  | Email                       | Password                  |
|-------|-----------------------------|---------------------------|
| Admin | admin@ucsiuniversity.edu.my | `ucsiADMIN#123`           |
| User  | john@ucsiuniversity.edu.my  | `ucsiJOHN#123`            |
| User  | mary@ucsiuniversity.edu.my  | `ucsiMARY#123`            |

---

## Folder Structure
```
UCSI_Road_Safety/
├── index.html              Entry point (sends users to login or their portal)
├── login.html              Login page
├── register.html           Registration page
├── check_connection.php    Database connection check
├── admin/                  Admin portal pages
├── user/                   User portal page
├── api/                    PHP files called by the pages (login, reports, forum, admin actions)
├── includes/               Shared PHP (session, access control, validation, helpers)
├── config/                 Database settings
├── database/               SQL file
└── assets/
    ├── css/                common.css (shared colours) + page styles
    ├── js/                 Page scripts and form validation
    ├── geojson/            UCSI campus boundary for the map
    └── uploads/            Photos uploaded by users and admins
```

`config/`, `includes/` and `database/` are blocked from the browser by `.htaccess`.