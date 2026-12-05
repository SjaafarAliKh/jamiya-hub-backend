# JamiyaHub Backend API

## Overview
This repository contains the Node.js, Express, and MongoDB backend for JamiyaHub. It provides a RESTful API for managing Rotating Savings Groups (Jamiya), handling authentication, Jamiya creation, membership approvals, cycle automation, and payment tracking.

## Related Links
- **Backend API:** https://jamiya-hub-backend.onrender.com
- **Frontend Application:** https://jamiya-hub-frontend.onrender.com
- **Frontend Repository:** https://github.com/SjaafarAliKh/jamiya-hub-frontend

## Technologies Used
- Node.js
- Express.js
- MongoDB & Mongoose
- JSON Web Tokens (JWT)
- bcrypt
- dotenv
- Morgan
- Helmet (Security)
- express-rate-limit
- Jest (Testing - *Planned*)
- Supertest (Testing - *Planned*)

## Features
- User registration and login (JWT Authentication)
- Role-based authorization (Organizer vs. Member)
- CRUD API endpoints for Jamiyas, Memberships, Cycles, Payments, and Announcements
- Request validation and custom error handling
- MongoDB relationships (One-to-Many, Many-to-Many)
- Rate Limiting (Protection against Brute Force)
- Database Transactions (Ensures financial data consistency)
- Atomic Updates (Prevents race conditions in payments)
- Search by Invite Code
- Clear Error Handling with proper HTTP status codes

## Project Structure
```text
server/
├── config/
├── controllers/
├── middleware/
├── models/
├── routes/
├── utils/
├── app.js (or server.js)
└── package.json
```

## Folder Responsibilities
| Folder | Purpose |
| :--- | :--- |
| config | Database connection configuration |
| controllers | HTTP request and response handling |
| middleware | Authentication, Rate Limiting, and Error handling |
| models | Mongoose schemas and models |
| routes | Express route definitions |
| utils | Helper functions (e.g., withTransaction) |

## Getting Started

### Prerequisites
- Node.js
- MongoDB locally or a MongoDB Atlas account

### Installation
1. Clone the repository
```bash
git clone https://github.com/SjaafarAliKh/jamiya-hub-backend.git
cd jamiya-hub-backend
```

2. Install dependencies
```bash
npm install
```

3. Create the environment file

Create `.env` in the root directory:
```env
PORT=3000
MONGODB_URI=your-connection-string
CLIENT_URL=http://localhost:5173
JWT_SECRET=unique-password-no-one-would-guess
NODE_ENV=development
```

4. Start the development server
```bash
npm run dev
```
The API should be available at: `http://localhost:3000`

## Database Models

### User
| Field | Type | Rules |
| :--- | :--- | :--- |
| username | String | Required, unique, trimmed |
| hashedPassword | String | Required, hashed |
| fullName | String | Required, trimmed |
| phone | String | Optional |
| createdAt | Date | Generated automatically |
| updatedAt | Date | Generated automatically |

### Jamiya
| Field | Type | Rules |
| :--- | :--- | :--- |
| name | String | Required |
| description | String | Optional |
| contributionAmount | Number | Required, min: 1 |
| frequency | String | Enum: 'weekly', 'monthly' |
| startDate | Date | Required |
| maxMembers | Number | Required, min: 2 |
| status | String | Enum: 'draft', 'active', 'completed' |
| inviteCode | String | Unique, auto-generated |
| organizer | ObjectId | Ref: User |

### Membership
| Field | Type | Rules |
| :--- | :--- | :--- |
| jamiya | ObjectId | Ref: Jamiya |
| user | ObjectId | Ref: User |
| role | String | Enum: 'organizer', 'member' |
| payoutPosition | Number | Unique per Jamiya |
| status | String | Enum: 'active', 'inactive' |

### Cycle
| Field | Type | Rules |
| :--- | :--- | :--- |
| jamiya | ObjectId | Ref: Jamiya |
| cycleNumber | Number | Required |
| dueDate | Date | Required |
| recipient | ObjectId | Ref: User |
| status | String | Enum: 'upcoming', 'active', 'completed' |

### Payment
| Field | Type | Rules |
| :--- | :--- | :--- |
| cycle | ObjectId | Ref: Cycle |
| payer | ObjectId | Ref: User |
| amount | Number | Required |
| status | String | Enum: 'pending', 'paid', 'confirmed' |
| paidAt | Date | Optional |
| confirmedBy | ObjectId | Ref: User |

### Announcement
| Field | Type | Rules |
| :--- | :--- | :--- |
| title | String | Required |
| body | String | Required |
| jamiya | ObjectId | Ref: Jamiya |
| author | ObjectId | Ref: User |

## Entity Relationships
- A **User** can be an organizer of many **Jamiyas** and a member of many others.
- A **Jamiya** has many **Memberships**, **Cycles**, and **Announcements**.
- A **Cycle** has many **Payments**.

## API Base URL
- Local development: `http://localhost:3000`
- Production: `https://jamiya-hub-backend.onrender.com`

## Endpoints

### Auth
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| POST | /auth/sign-up | Public | Register a new user |
| POST | /auth/sign-in | Public | Login and get JWT |
| GET | /auth/me | Authenticated | Get current user profile |

### Jamiyas
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| GET | /jamiyas | Authenticated | Get all draft Jamiyas |
| GET | /jamiyas/my | Authenticated | Get user's Jamiyas |
| GET | /jamiyas/:id | Authenticated | Get Jamiya details |
| POST | /jamiyas | Authenticated | Create a Jamiya |
| PUT | /jamiyas/:id | Organizer | Update a Jamiya |
| DELETE | /jamiyas/:id | Organizer | Delete a Jamiya |
| GET | /jamiyas/by-invite/:code | Authenticated | Get Jamiya by invite code |

### Memberships & Join Requests
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| GET | /memberships | Authenticated | Get user memberships |
| GET | /memberships/jamiyas/:jamiyaId | Organizer | Get all Jamiya members |
| PUT | /memberships/:id | Organizer | Update Payout Position/Status |
| DELETE | /memberships/:id | Organizer | Deactivate a member |
| POST | /join-requests/jamiyas/:jamiyaId | Authenticated | Request to join |
| PUT | /join-requests/jamiyas/:jamiyaId/:requestId/approve | Organizer | Approve request |
| PUT | /join-requests/jamiyas/:jamiyaId/:requestId/reject | Organizer | Reject request |

### Cycles & Payments
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| POST | /cycles/jamiyas/:jamiyaId/start | Organizer | Start Jamiya (generate cycles) |
| GET | /cycles/jamiyas/:jamiyaId/cycles | Member | Get Jamiya cycles |
| GET | /cycles/:cycleId | Member | Get cycle details |
| PUT | /cycles/:cycleId/complete | Organizer | Complete cycle |
| GET | /payments/my | Authenticated | Get user payments |
| PUT | /payments/:paymentId/mark-paid | Member | Mark payment as paid |
| PUT | /payments/:paymentId/confirm | Organizer | Confirm payment |

### Announcements
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| POST | /announcements/jamiyas/:jamiyaId/announcements | Organizer | Create announcement |
| GET | /announcements/jamiyas/:jamiyaId/announcements | Member | Get announcements |
| PUT | /announcements/jamiyas/:jamiyaId/announcements/:id | Organizer | Update announcement |
| DELETE | /announcements/jamiyas/:jamiyaId/announcements/:id | Organizer | Delete announcement |

## Status Codes
| Status | Meaning in this API |
| :--- | :--- |
| 200 | Successful request |
| 201 | Resource created |
| 400 | Invalid request / validation error |
| 401 | Authentication required or invalid |
| 403 | Authenticated but not permitted |
| 404 | Resource not found |
| 409 | Resource conflict (e.g., duplicate request) |
| 429 | Too many requests (Rate limit) |
| 500 | Unexpected server error |

## Testing
*Automated tests are planned for future implementation.*

## Future Enhancements
- Email verification and password reset (Nodemailer).
- Real-time notifications (Sockets).
- Export reports to PDF/Excel.

## Team Members
| Name | GitHub | Responsibilities |
| :--- | :--- | :--- |
| Sayed Jaafar | [SjaafarAliKh](https://github.com/SjaafarAliKh) | Jamiya, Join Request and Payment APIs, Membership rules, Cycle generation and completion, transactions, security hardening (Helmet, rate limiting, password policy), deployment |
| Jefry | [jefry03](https://github.com/jefry03) | Initial Membership, Jamiya and Announcement models, first versions of Membership, Announcement and Cycle controllers and routes |

## Credits
Developed as part of the MERN Stack Bootcamp.