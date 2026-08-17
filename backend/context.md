# Plateforme Intelligente de Coordination des Urgences (PICU)

## 📋 Project Overview

**Objective:** Optimize patient flow at CHU Hassan II emergency department by providing a digital solution that streamlines processes, reduces wait times, and improves visibility on resource occupancy (staff, boxes, beds).

**Expected Results:**
- Measurable reduction in average patient wait time
- Better distribution of workload among medical teams
- Increased transparency for patients regarding estimated care time

---

## 🏗️ Technical Stack

### Frontend
- **Framework:** React (for reactive interface)
- **Real-time:** Socket.IO client
- **Authentication:** JWT handling

### Backend
- **Framework:** Express.js (robust logic management)
- **Database:** PostgreSQL (data persistence)
- **Real-time:** Socket.IO server
- **Authentication:** JWT (bcrypt for password hashing)
- **AI Integration:** LLM API for triage analysis

### Database
- **System:** PostgreSQL
- **Schema:** Comprehensive emergency department management system
- **Location:** Already created in pgAdmin

---

## 🗄️ Database Schema Overview

### Core Tables

#### User Management
- **`roles`**: System roles (Admin, Doctor, Nurse, Receptionist, Chief, Assistant)
- **`users`**: User accounts with authentication
- **`user_roles`**: Many-to-many relationship between users and roles

#### Patient Management
- **`patients`**: Patient demographic information
- **`emergency_visits`**: Core visit tracking with arrival/departure times
- **`visit_symptoms`**: Many-to-many relationship for symptoms per visit

#### Triage System
- **`symptoms`**: Standardized symptom catalog
- **`ai_triage`**: AI-generated triage recommendations with confidence scores
- **`nurse_triage`**: Human-validated triage decisions
- **`zones`**: Emergency department zones (Pré urgence, Déchocage, Pédiatrie, Médecine, Chirurgie, Observation)

#### Queue Management
- **`queue`**: Patient queue with priority and position tracking

#### Resource Management
- **`resources`**: Physical resources (rooms, beds, equipment)
- **`resource_assignments`**: Resource allocation to visits
- **`staff_availability`**: Real-time staff availability status

#### Clinical Process
- **`consultations`**: Doctor consultation records
- **`prescriptions`**: Prescription headers
- **`prescription_items`**: Individual prescription items

#### System
- **`notifications`**: System notifications
- **`patient_event_logs`**: Patient journey event tracking
- **`audit_logs`**: System audit trail

---

## 🔑 Key Features

### 1. Enregistrement Rapide (Quick Registration)
- Essential information capture at arrival
- Fields: civil status, symptoms, arrival time
- Unique patient ID generation

### 2. Pré-triage Assisté par IA (AI-Assisted Pre-triage)
- Symptom analysis using LLM model
- Priority suggestion (P1-P5)
- Zone orientation recommendation
- Human validation required
- Confidence scoring and justification

### 3. Gestion Dynamique du Temps (Dynamic Time Management)
- Automatic stopwatch at patient arrival
- Real-time countdown display
- Unique ID-based patient tracking
- Estimated wait time calculations

### 4. Tableau de Bord de Pilotage (Management Dashboard)
- Global service view for chief of service
- Saturation rate monitoring
- Resource availability tracking
- Real-time statistics

### 5. Interface Soignant Fluide (Fluid Staff Interface)
- Mobile application for doctors and nurses
- One-click availability signaling
- Real-time status updates
- Improved reactivity

---

## 🔌 API Structure

### Authentication Endpoints
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user
- `POST /api/auth/logout` - User logout

### Patient Management
- `POST /api/patients` - Register new patient
- `GET /api/patients/:id` - Get patient details
- `GET /api/patients` - List patients (with pagination)

### Emergency Visits
- `POST /api/visits` - Create new emergency visit
- `GET /api/visits/:id` - Get visit details
- `GET /api/visits` - List active visits
- `PUT /api/visits/:id` - Update visit status
- `POST /api/visits/:id/departure` - Record patient departure

### Triage
- `POST /api/triage/ai` - Get AI triage recommendation
- `POST /api/triage/nurse` - Submit nurse triage validation
- `GET /api/triage/visit/:id` - Get triage status for visit

### Queue Management
- `GET /api/queue` - Get current queue
- `POST /api/queue/:id/call` - Call next patient
- `GET /api/queue/position/:visitId` - Get patient position

### Resources
- `GET /api/resources` - List all resources
- `GET /api/resources/available` - Get available resources
- `POST /api/resources/assign` - Assign resource to visit
- `PUT /api/resources/:id/status` - Update resource status

### Staff Availability
- `GET /api/staff/availability` - Get staff availability
- `PUT /api/staff/:id/availability` - Update staff availability
- `POST /api/staff/:id/check-in` - Staff check-in
- `POST /api/staff/:id/check-out` - Staff check-out

### Dashboard
- `GET /api/dashboard/stats` - Get dashboard statistics
- `GET /api/dashboard/saturation` - Get saturation rates
- `GET /api/dashboard/performance` - Get performance metrics

### Debug/Health
- `GET /health` - Basic health check
- `GET /debug` - Comprehensive debug information
- `GET /debug/db-status` - Database status
- `GET /debug/db-pool` - Database pool statistics

---

## 🔌 Socket.IO Events

### Client → Server
- `join-room` - Join specific room (zone/dashboard)
- `staff-availability-update` - Update staff availability
- `patient-check-in` - New patient arrival
- `patient-called` - Patient called for consultation
- `consultation-start` - Consultation started
- `consultation-end` - Consultation ended

### Server → Client
- `queue-update` - Queue position updates
- `staff-status-change` - Staff availability changes
- `new-patient` - New patient notification
- `patient-called` - Patient called notification
- `resource-update` - Resource availability changes
- `dashboard-update` - Dashboard statistics update

---

## 🔐 Security

### Authentication
- JWT tokens for API authentication
- Token expiration: 24 hours
- Refresh token mechanism
- Password hashing with bcrypt

### Authorization
- Role-based access control (RBAC)
- Route protection by role
- Audit logging for sensitive operations

---

## 📊 Priority Levels

- **P1** - Critical (immediate attention)
- **P2** - Urgent (within 15 minutes)
- **P3** - Semi-urgent (within 1 hour)
- **P4** - Non-urgent (within 2 hours)
- **P5** - Minimal (within 4 hours)

---

## 🏥 Zones Structure

1. **Pré urgence** (Capacity: 10) - Pre-admission zone
2. **Déchocage** (Capacity: 2) - Shock room
3. **Pédiatrie** (Capacity: 5) - Pediatric zone
4. **Médecine** (Capacity: 15) - General medicine
5. **Chirurgie** (Capacity: 8) - Surgical zone
6. **Observation** (Capacity: 6) - Observation zone

---

## 🚀 Development Guidelines

### Environment Setup
1. Install dependencies: `npm install`
2. Configure environment variables in `.env`
3. Ensure PostgreSQL is running
4. Run database migrations if needed
5. Start development server: `npm run dev`

### Code Structure
```
backend/
├── config/
│   └── database.js          # PostgreSQL connection
├── routes/
│   ├── api.js               # Main API routes
│   ├── auth.js              # Authentication routes
│   ├── patients.js          # Patient management
│   ├── visits.js            # Emergency visits
│   ├── triage.js            # Triage endpoints
│   ├── queue.js             # Queue management
│   ├── resources.js         # Resource management
│   ├── staff.js             # Staff availability
│   └── dashboard.js         # Dashboard endpoints
├── middleware/
│   ├── auth.js              # JWT authentication
│   ├── roleCheck.js         # Role authorization
│   └── errorHandler.js      # Error handling
├── controllers/
│   ├── authController.js
│   ├── patientController.js
│   ├── visitController.js
│   ├── triageController.js
│   └── dashboardController.js
├── services/
│   ├── aiTriage.js          # AI integration
│   ├── queueService.js      # Queue logic
│   └── notificationService.js
├── socket/
│   └── index.js             # Socket.IO setup
├── server.js                # Main server file
├── db.sql                   # Database schema
└── context.md               # This file
```

### API Response Format
```json
{
  "success": true,
  "data": { ... },
  "message": "Operation successful",
  "timestamp": "2026-07-04T10:30:00Z"
}
```

### Error Response Format
```json
{
  "success": false,
  "error": "Error message",
  "code": "ERROR_CODE",
  "timestamp": "2026-07-04T10:30:00Z"
}
```

---

## 🧪 Testing

### Health Check
- `GET /health` - Basic connectivity test
- `GET /debug` - Comprehensive system check

### Database Testing
- `GET /debug/db-status` - Database connection details
- `GET /debug/db-pool` - Connection pool statistics

---

## 📝 Notes

- Database schema is already created in pgAdmin
- Focus on implementing API endpoints and real-time features
- AI integration should be modular for easy model swapping
- Mobile-first approach for staff interface
- Real-time updates are critical for user experience
- Audit all sensitive operations
- Implement proper error handling and logging

---

## 🎯 Next Steps

1. Complete authentication system (JWT)
2. Implement patient registration flow
3. Build AI triage integration
4. Create queue management system
5. Develop real-time Socket.IO events
6. Build management dashboard
7. Implement staff availability system
8. Add comprehensive error handling
9. Create mobile staff interface
10. Performance optimization and testing