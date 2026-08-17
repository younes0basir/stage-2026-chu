# PICU Backend API List

## 📋 API Implementation Roadmap

This document lists all 70 backend APIs to be implemented for the Plateforme Intelligente de Coordination des Urgences (PICU) project.

---

## 🔐 Authentication APIs

### 1. Register User
- **Method:** `POST`
- **Endpoint:** `/api/auth/register`
- **Description:** Register a new user account
- **Request Body:**
  ```json
  {
    "first_name": "string",
    "last_name": "string",
    "email": "string",
    "phone": "string",
    "password": "string",
    "role": "string"
  }
  ```
- **Response:** User object with JWT token
- **Priority:** HIGH

### 2. Login
- **Method:** `POST`
- **Endpoint:** `/api/auth/login`
- **Description:** Authenticate user and return JWT token
- **Request Body:**
  ```json
  {
    "email": "string",
    "password": "string"
  }
  ```
- **Response:** User object with JWT token
- **Priority:** HIGH

### 3. Get Current User
- **Method:** `GET`
- **Endpoint:** `/api/auth/me`
- **Description:** Get currently authenticated user details
- **Headers:** `Authorization: Bearer <token>`
- **Response:** Current user object
- **Priority:** HIGH

### 4. Logout
- **Method:** `POST`
- **Endpoint:** `/api/auth/logout`
- **Description:** Logout user (invalidate token)
- **Headers:** `Authorization: Bearer <token>`
- **Response:** Success message
- **Priority:** MEDIUM

### 5. Refresh Token
- **Method:** `POST`
- **Endpoint:** `/api/auth/refresh`
- **Description:** Refresh JWT token
- **Request Body:**
  ```json
  {
    "refresh_token": "string"
  }
  ```
- **Response:** New JWT token
- **Priority:** MEDIUM

---

## 👤 Patient Management APIs

### 6. Register Patient
- **Method:** `POST`
- **Endpoint:** `/api/patients`
- **Description:** Register a new patient
- **Request Body:**
  ```json
  {
    "national_id": "string",
    "first_name": "string",
    "last_name": "string",
    "birth_date": "YYYY-MM-DD",
    "gender": "string",
    "phone": "string",
    "address": "string"
  }
  ```
- **Response:** Created patient object
- **Priority:** HIGH

### 7. Get Patient by ID
- **Method:** `GET`
- **Endpoint:** `/api/patients/:id`
- **Description:** Get patient details by ID
- **Response:** Patient object
- **Priority:** HIGH

### 8. List Patients
- **Method:** `GET`
- **Endpoint:** `/api/patients`
- **Description:** List patients with pagination and search
- **Query Parameters:**
  - `page` (optional): Page number
  - `limit` (optional): Items per page
  - `search` (optional): Search term (name, national_id, phone)
- **Response:** Paginated patient list
- **Priority:** MEDIUM

### 9. Update Patient
- **Method:** `PUT`
- **Endpoint:** `/api/patients/:id`
- **Description:** Update patient information
- **Request Body:** Partial patient object
- **Response:** Updated patient object
- **Priority:** MEDIUM

### 10. Get Patient History
- **Method:** `GET`
- **Endpoint:** `/api/patients/:id/history`
- **Description:** Get patient's emergency visit history
- **Response:** Array of past visits
- **Priority:** LOW

---

## 🚑 Emergency Visit APIs

### 11. Create Emergency Visit
- **Method:** `POST`
- **Endpoint:** `/api/visits`
- **Description:** Create a new emergency visit
- **Request Body:**
  ```json
  {
    "patient_id": "integer",
    "arrival_mode": "string",
    "chief_complaint": "string",
    "symptoms": [
      {
        "symptom_id": "integer",
        "severity": "integer"
      }
    ]
  }
  ```
- **Response:** Created visit object with unique ID
- **Priority:** HIGH

### 12. Get Visit by ID
- **Method:** `GET`
- **Endpoint:** `/api/visits/:id`
- **Description:** Get emergency visit details
- **Response:** Complete visit object with patient, triage, queue info
- **Priority:** HIGH

### 13. List Active Visits
- **Method:** `GET`
- **Endpoint:** `/api/visits/active`
- **Description:** List all active emergency visits
- **Query Parameters:**
  - `zone` (optional): Filter by zone
  - `priority` (optional): Filter by priority
- **Response:** Array of active visits
- **Priority:** HIGH

### 14. Update Visit Status
- **Method:** `PUT`
- **Endpoint:** `/api/visits/:id/status`
- **Description:** Update visit status
- **Request Body:**
  ```json
  {
    "status": "string"
  }
  ```
- **Response:** Updated visit object
- **Priority:** HIGH

### 15. Record Patient Departure
- **Method:** `POST`
- **Endpoint:** `/api/visits/:id/departure`
- **Description:** Record patient departure time
- **Response:** Updated visit object with departure time
- **Priority:** HIGH

### 16. Get Visit by Unique ID
- **Method:** `GET`
- **Endpoint:** `/api/visits/code/:uniqueCode`
- **Description:** Get visit by patient-facing unique ID
- **Response:** Visit object with current status and wait time
- **Priority:** HIGH

---

## 🤖 AI Triage APIs

### 17. Get AI Triage Recommendation
- **Method:** `POST`
- **Endpoint:** `/api/triage/ai`
- **Description:** Get AI-powered triage recommendation
- **Request Body:**
  ```json
  {
    "visit_id": "integer",
    "symptoms": [
      {
        "name": "string",
        "severity": "integer",
        "description": "string"
      }
    ],
    "additional_info": "string"
  }
  ```
- **Response:**
  ```json
  {
    "priority": "P1-P5",
    "zone_id": "integer",
    "zone_name": "string",
    "confidence": "number",
    "justification": "string",
    "recommendations": ["string"]
  }
  ```
- **Priority:** HIGH

### 18. Save AI Triage Result
- **Method:** `POST`
- **Endpoint:** `/api/triage/ai/save`
- **Description:** Save AI triage result to database
- **Request Body:** AI triage result object
- **Response:** Saved triage record
- **Priority:** HIGH

---

## 👩‍⚕️ Nurse Triage APIs

### 19. Submit Nurse Triage
- **Method:** `POST`
- **Endpoint:** `/api/triage/nurse`
- **Description:** Submit nurse-validated triage decision
- **Request Body:**
  ```json
  {
    "visit_id": "integer",
    "priority": "P1-P5",
    "zone_id": "integer",
    "notes": "string",
    "ai_accepted": "boolean"
  }
  ```
- **Response:** Created nurse triage record
- **Note:** `ai_accepted` field is persisted in database ✅
- **Priority:** HIGH

### 20. Get Triage Status
- **Method:** `GET`
- **Endpoint:** `/api/triage/visit/:visitId`
- **Description:** Get triage status for a visit
- **Response:** Both AI and nurse triage results
- **Priority:** HIGH

### 21. Update Nurse Triage
- **Method:** `PUT`
- **Endpoint:** `/api/triage/nurse/:id`
- **Description:** Update existing nurse triage
- **Request Body:** Partial nurse triage object
- **Response:** Updated triage record
- **Priority:** MEDIUM

---

## 📋 Queue Management APIs

### 22. Get Current Queue
- **Method:** `GET`
- **Endpoint:** `/api/queue`
- **Description:** Get current queue for all zones with status filtering
- **Query Parameters:**
  - `zone` (optional): Filter by zone
  - `status` (optional): Filter by status ('waiting', 'called', 'assigned')
- **Response:** Array of queued patients with positions and resource assignments
- **Priority:** HIGH

### 22b. Get Called Patients
- **Method:** `GET`
- **Endpoint:** `/api/queue/called-patients`
- **Description:** Get patients who have been called but not yet assigned to a bed/resource
- **Query Parameters:**
  - `zone` (optional): Filter by zone
- **Response:** Array of called patients waiting for bed assignment
- **Priority:** HIGH

### 22c. Assign Patient to Bed
- **Method:** `POST`
- **Endpoint:** `/api/queue/assign-to-bed`
- **Description:** Manually assign a called patient to a specific bed/resource
- **Request Body:**
  ```json
  {
    "visit_id": "integer",
    "resource_id": "integer"
  }
  ```
- **Response:** Assignment details with resource information
- **Priority:** HIGH

### 23. Get Patient Position
- **Method:** `GET`
- **Endpoint:** `/api/queue/position/:visitId`
- **Description:** Get patient's current queue position
- **Response:**
  ```json
  {
    "position": "integer",
    "estimated_wait_minutes": "integer",
    "priority": "string",
    "zone": "string"
  }
  ```
- **Priority:** HIGH

### 24. Call Next Patient
- **Method:** `POST`
- **Endpoint:** `/api/queue/call`
- **Description:** Call next patient from queue
- **Request Body:**
  ```json
  {
    "zone_id": "integer",
    "resource_id": "integer"
  }
  ```
- **Response:** Called patient visit object
- **Priority:** HIGH

### 25. Update Queue Position
- **Method:** `PUT`
- **Endpoint:** `/api/queue/:visitId/position`
- **Description:** Manually update patient queue position
- **Request Body:**
  ```json
  {
    "new_position": "integer"
  }
  ```
- **Response:** Updated queue record
- **Priority:** MEDIUM

### 26. Remove from Queue
- **Method:** `DELETE`
- **Endpoint:** `/api/queue/:visitId`
- **Description:** Remove patient from queue
- **Response:** Success message
- **Priority:** MEDIUM

---

## 🏥 Resource Management APIs

### 27. List All Resources
- **Method:** `GET`
- **Endpoint:** `/api/resources`
- **Description:** List all physical resources
- **Query Parameters:**
  - `type` (optional): Filter by type (bed, room, equipment)
  - `zone` (optional): Filter by zone
  - `status` (optional): Filter by status
- **Response:** Array of resources
- **Priority:** HIGH

### 28. Get Available Resources
- **Method:** `GET`
- **Endpoint:** `/api/resources/available`
- **Description:** Get currently available resources
- **Query Parameters:**
  - `type` (optional): Filter by type
  - `zone_id` (optional): Filter by zone
- **Response:** Array of available resources
- **Priority:** HIGH

### 29. Assign Resource to Visit
- **Method:** `POST`
- **Endpoint:** `/api/resources/assign`
- **Description:** Assign a resource to a patient visit
- **Request Body:**
  ```json
  {
    "visit_id": "integer",
    "resource_id": "integer"
  }
  ```
- **Response:** Created resource assignment
- **Priority:** HIGH

### 30. Update Resource Status
- **Method:** `PUT`
- **Endpoint:** `/api/resources/:id/status`
- **Description:** Update resource availability status
- **Request Body:**
  ```json
  {
    "status": "string"
  }
  ```
- **Response:** Updated resource object
- **Priority:** HIGH

### 31. Release Resource
- **Method:** `POST`
- **Endpoint:** `/api/resources/:id/release`
- **Description:** Release resource from current assignment
- **Response:** Success message
- **Priority:** HIGH

### 32. Create Resource
- **Method:** `POST`
- **Endpoint:** `/api/resources`
- **Description:** Create a new resource
- **Request Body:**
  ```json
  {
    "name": "string",
    "type": "string",
    "zone_id": "integer",
    "capacity": "integer"
  }
  ```
- **Response:** Created resource object
- **Priority:** MEDIUM

---

## 👨‍⚕️ Staff Management APIs

### 33. Get Staff Availability
- **Method:** `GET`
- **Endpoint:** `/api/staff/availability`
- **Description:** Get all staff availability status
- **Query Parameters:**
  - `role` (optional): Filter by role
  - `zone` (optional): Filter by zone
- **Response:** Array of staff with availability
- **Priority:** HIGH

### 34. Update Staff Availability
- **Method:** `PUT`
- **Endpoint:** `/api/staff/:id/availability`
- **Description:** Update staff availability status
- **Request Body:**
  ```json
  {
    "is_available": "boolean",
    "current_zone_id": "integer"
  }
  ```
- **Response:** Updated staff availability
- **Priority:** HIGH

### 35. Staff Check-in
- **Method:** `POST`
- **Endpoint:** `/api/staff/:id/check-in`
- **Description:** Staff check-in for shift
- **Request Body:**
  ```json
  {
    "zone_id": "integer"
  }
  ```
- **Response:** Updated staff status
- **Priority:** HIGH

### 36. Staff Check-out
- **Method:** `POST`
- **Endpoint:** `/api/staff/:id/check-out`
- **Description:** Staff check-out from shift
- **Response:** Updated staff status
- **Priority:** HIGH

### 37. List Staff
- **Method:** `GET`
- **Endpoint:** `/api/staff`
- **Description:** List all staff members
- **Query Parameters:**
  - `role` (optional): Filter by role
- **Response:** Array of staff members
- **Priority:** MEDIUM

---

## 📊 Dashboard APIs

### 38. Get Dashboard Statistics
- **Method:** `GET`
- **Endpoint:** `/api/dashboard/stats`
- **Description:** Get overall dashboard statistics
- **Response:**
  ```json
  {
    "total_patients_today": "integer",
    "active_visits": "integer",
    "patients_in_queue": "integer",
    "average_wait_time": "integer",
    "available_doctors": "integer",
    "available_nurses": "integer",
    "available_resources": "integer"
  }
  ```
- **Priority:** HIGH

### 39. Get Saturation Rates
- **Method:** `GET`
- **Endpoint:** `/api/dashboard/saturation`
- **Description:** Get saturation rates by zone
- **Response:**
  ```json
  {
    "zones": [
      {
        "zone_id": "integer",
        "zone_name": "string",
        "current_patients": "integer",
        "capacity": "integer",
        "saturation_rate": "number"
      }
    ],
    "overall_saturation": "number"
  }
  ```
- **Priority:** HIGH

### 40. Get Performance Metrics
- **Method:** `GET`
- **Endpoint:** `/api/dashboard/performance`
- **Description:** Get performance metrics
- **Query Parameters:**
  - `period` (optional): today, week, month
- **Response:**
  ```json
  {
    "average_wait_time": "integer",
    "average_treatment_time": "integer",
    "patients_per_hour": "number",
    "triage_accuracy": "number"
  }
  ```
- **Priority:** MEDIUM

### 41. Get Zone Statistics
- **Method:** `GET`
- **Endpoint:** `/api/dashboard/zone/:zoneId`
- **Description:** Get statistics for specific zone
- **Response:** Zone-specific statistics
- **Priority:** MEDIUM

---

## 💊 Consultation APIs

### 42. Start Consultation
- **Method:** `POST`
- **Endpoint:** `/api/consultations`
- **Description:** Start a new consultation
- **Request Body:**
  ```json
  {
    "visit_id": "integer",
    "doctor_id": "integer",
    "resource_assignment_id": "integer"
  }
  ```
- **Response:** Created consultation object
- **Priority:** HIGH

### 43. End Consultation
- **Method:** `POST`
- **Endpoint:** `/api/consultations/:id/end`
- **Description:** End consultation and record details
- **Request Body:**
  ```json
  {
    "diagnosis": "string",
    "notes": "string"
  }
  ```
- **Response:** Updated consultation object
- **Priority:** HIGH

### 44. Get Consultation by ID
- **Method:** `GET`
- **Endpoint:** `/api/consultations/:id`
- **Description:** Get consultation details
- **Response:** Consultation object with prescription
- **Priority:** MEDIUM

### 45. Get Visit Consultations
- **Method:** `GET`
- **Endpoint:** `/api/visits/:visitId/consultations`
- **Description:** Get all consultations for a visit
- **Response:** Array of consultations
- **Priority:** MEDIUM

---

## 💉 Prescription APIs

### 46. Create Prescription
- **Method:** `POST`
- **Endpoint:** `/api/prescriptions`
- **Description:** Create a new prescription
- **Request Body:**
  ```json
  {
    "consultation_id": "integer",
    "doctor_id": "integer",
    "items": [
      {
        "medication_name": "string",
        "dosage": "string",
        "frequency": "string",
        "duration": "string"
      }
    ]
  }
  ```
- **Response:** Created prescription with items
- **Note:** Backend must map fields to renamed database columns (per migration Fix #6)
- **Priority:** MEDIUM

### 47. Get Prescription by ID
- **Method:** `GET`
- **Endpoint:** `/api/prescriptions/:id`
- **Description:** Get prescription details
- **Response:** Prescription object with items
- **Priority:** MEDIUM

---

## 📢 Notification APIs

### 48. Get User Notifications
- **Method:** `GET`
- **Endpoint:** `/api/notifications`
- **Description:** Get notifications for current user
- **Query Parameters:**
  - `unread_only` (optional): Filter unread only
- **Response:** Array of notifications
- **Priority:** MEDIUM

### 49. Mark Notification as Read
- **Method:** `PUT`
- **Endpoint:** `/api/notifications/:id/read`
- **Description:** Mark notification as read
- **Response:** Updated notification
- **Priority:** MEDIUM

### 50. Create Notification
- **Method:** `POST`
- **Endpoint:** `/api/notifications`
- **Description:** Create a new notification
- **Request Body:**
  ```json
  {
    "user_id": "integer",
    "title": "string",
    "message": "string",
    "type": "string"
  }
  ```
- **Response:** Created notification
- **Priority:** LOW

---

## 🏗️ System/Configuration APIs

### 51. Get Zones
- **Method:** `GET`
- **Endpoint:** `/api/zones`
- **Description:** Get all zones
- **Response:** Array of zones
- **Priority:** MEDIUM

### 52. Get Symptoms
- **Method:** `GET`
- **Endpoint:** `/api/symptoms`
- **Description:** Get all symptoms
- **Query Parameters:**
  - `category` (optional): Filter by category
- **Response:** Array of symptoms
- **Priority:** MEDIUM

### 53. Get Roles
- **Method:** `GET`
- **Endpoint:** `/api/roles`
- **Description:** Get all system roles
- **Response:** Array of roles
- **Priority:** LOW

### 54. Create Symptom
- **Method:** `POST`
- **Endpoint:** `/api/symptoms`
- **Description:** Create a new symptom
- **Request Body:**
  ```json
  {
    "name": "string",
    "category": "string"
  }
  ```
- **Response:** Created symptom
- **Priority:** LOW

---

## 🔍 Debug/Health APIs

### 55. Health Check
- **Method:** `GET`
- **Endpoint:** `/health`
- **Description:** Basic health check
- **Response:** System health status
- **Priority:** HIGH (✅ Already implemented)

### 56. Debug Console
- **Method:** `GET`
- **Endpoint:** `/debug`
- **Description:** Comprehensive debug information
- **Response:** Complete system debug info
- **Priority:** HIGH (✅ Already implemented)
- **Access:** Admin only

### 57. Database Status
- **Method:** `GET`
- **Endpoint:** `/debug/db-status`
- **Description:** Database connection details
- **Response:** Database status and information
- **Priority:** HIGH (✅ Already implemented)
- **Access:** Admin only

### 58. Database Pool Status
- **Method:** `GET`
- **Endpoint:** `/debug/db-pool`
- **Description:** Database pool statistics
- **Response:** Pool statistics and performance
- **Priority:** HIGH (✅ Already implemented)
- **Access:** Admin only

---

## 📝 Implementation Priority Order

### Phase 1: Core Authentication & Basic Operations (HIGH)
1. Authentication APIs (1-5)
2. Patient Management APIs (6-9)
3. Emergency Visit APIs (11-16)
4. Debug APIs (55-58) ✅ Done

### Phase 2: Triage System (HIGH)
5. AI Triage APIs (17-18)
6. Nurse Triage APIs (19-21)
7. Queue Management APIs (22-26)

### Phase 3: Resource & Staff Management (HIGH)
8. Resource Management APIs (27-32)
9. Staff Management APIs (33-37)

### Phase 4: Clinical Operations (MEDIUM)
10. Consultation APIs (42-45)
11. Prescription APIs (46-47)

### Phase 5: Dashboard & Analytics (MEDIUM)
12. Dashboard APIs (38-41)

### Phase 6: Supporting Features (LOW)
13. Notification APIs (48-50, 66)
14. System/Configuration APIs (51-54)

### Phase 7: Advanced Features (MEDIUM/LOW)
15. Additional Endpoints (59-70)

---

## 🔒 Authentication Requirements

### Public Endpoints (No Authentication)
- POST `/api/auth/register`
- POST `/api/auth/login`
- POST `/api/auth/refresh`
- GET `/health`

### Protected Endpoints (JWT Required)
- All other endpoints require valid JWT token
- Role-based access control for specific endpoints:
  - **Admin**: Full access including debug endpoints (`/debug`, `/debug/db-status`, `/debug/db-pool`)
  - **Doctor**: Clinical operations, consultations, prescriptions
  - **Nurse**: Triage, patient management, queue operations
  - **Receptionist**: Patient registration, visit creation
  - **Chief**: Dashboard access, staff management
  - **Assistant**: Limited read access

---

## 📊 Response Format Standards

### Success Response
```json
{
  "success": true,
  "data": { ... },
  "message": "Operation successful",
  "timestamp": "ISO-8601 datetime"
}
```

### Error Response
```json
{
  "success": false,
  "error": "Error message",
  "code": "ERROR_CODE",
  "details": { ... },
  "timestamp": "ISO-8601 datetime"
}
```

### Pagination Response
```json
{
  "success": true,
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "pages": 5
  },
  "timestamp": "ISO-8601 datetime"
}
```

---

## ➕ Additional Endpoints

### 59. Assign Admin Role
- **Method:** `POST`
- **Endpoint:** `/api/auth/admin/assign-role`
- **Description:** Assign role to user (Admin only)
- **Request Body:**
  ```json
  {
    "user_id": "integer",
    "role_id": "integer"
  }
  ```
- **Response:** Updated user roles
- **Priority:** HIGH
- **Access:** Admin only

### 60. Delete Patient (Soft Delete)
- **Method:** `DELETE`
- **Endpoint:** `/api/patients/:id`
- **Description:** Soft delete patient (mark as inactive)
- **Response:** Success message
- **Priority:** MEDIUM

### 61. Get Visit Timeline
- **Method:** `GET`
- **Endpoint:** `/api/visits/:id/timeline`
- **Description:** Get complete timeline of events for a visit
- **Response:** Array of chronological events (arrival, triage, queue, consultation, departure)
- **Priority:** MEDIUM

### 62. Get Prescription PDF
- **Method:** `GET`
- **Endpoint:** `/api/prescriptions/:id/pdf`
- **Description:** Generate PDF for prescription
- **Response:** PDF file
- **Priority:** MEDIUM

### 63. Transfer Patient
- **Method:** `POST`
- **Endpoint:** `/api/visits/:id/transfer`
- **Description:** Transfer patient to different zone
- **Request Body:**
  ```json
  {
    "target_zone_id": "integer",
    "reason": "string"
  }
  ```
- **Response:** Updated visit with new zone
- **Priority:** HIGH

### 64. Get Staff Schedule
- **Method:** `GET`
- **Endpoint:** `/api/staff/:id/schedule`
- **Description:** Get staff member's schedule
- **Query Parameters:**
  - `start_date` (optional): Start date
  - `end_date` (optional): End date
- **Response:** Staff schedule with shifts
- **Priority:** MEDIUM

### 65. Get Audit Logs
- **Method:** `GET`
- **Endpoint:** `/api/audit-logs`
- **Description:** Get system audit logs
- **Query Parameters:**
  - `start_date` (optional): Filter by start date
  - `end_date` (optional): Filter by end date
  - `user_id` (optional): Filter by user
  - `action` (optional): Filter by action type
- **Response:** Paginated audit logs
- **Priority:** MEDIUM
- **Access:** Admin only

### 66. Mark All Notifications as Read
- **Method:** `PUT`
- **Endpoint:** `/api/notifications/read-all`
- **Description:** Mark all notifications for current user as read
- **Response:** Success message
- **Priority:** LOW

### 67. Get Resource History
- **Method:** `GET`
- **Endpoint:** `/api/resources/:id/history`
- **Description:** Get assignment history for a resource
- **Response:** Array of past assignments
- **Priority:** LOW

### 68. Auto-Assign Queue
- **Method:** `POST`
- **Endpoint:** `/api/queue/auto-assign`
- **Description:** Automatically assign patients to available resources
- **Request Body:**
  ```json
  {
    "zone_id": "integer"
  }
  ```
- **Response:** Assignment results
- **Priority:** MEDIUM

### 69. Get Live Dashboard
- **Method:** `GET`
- **Endpoint:** `/api/dashboard/live`
- **Description:** Get real-time dashboard data (WebSocket/Server-Sent Events)
- **Response:** Live dashboard stream
- **Priority:** HIGH

### 70. Search Patients
- **Method:** `GET`
- **Endpoint:** `/api/patients/search`
- **Description:** Advanced patient search
- **Query Parameters:**
  - `query` (required): Search query
  - `filters` (optional): JSON filter object
- **Response:** Array of matching patients
- **Priority:** MEDIUM

---

## 🎯 API Status Legend

- ✅ **Implemented** - API is already created
- 🔴 **Not Started** - API needs to be implemented
- 🟡 **In Progress** - API is currently being implemented
- 🟢 **Testing** - API is implemented and being tested

---

## 📅 Implementation Timeline Estimate

- **Phase 1**: 2-3 days
- **Phase 2**: 3-4 days
- **Phase 3**: 2-3 days
- **Phase 4**: 2-3 days
- **Phase 5**: 2-3 days
- **Phase 6**: 1-2 days
- **Phase 7**: 2-3 days

**Total Estimated Time**: 14-20 days for complete API implementation (70 APIs)