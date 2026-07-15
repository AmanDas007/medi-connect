# 🏥 Medi-Connect

AI-Powered Full-Stack Healthcare Platform for Smart Doctor Discovery, Appointment Booking, and Intelligent Scheduling.

![Next.js](https://img.shields.io/badge/Next.js-14-black)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-green)
![Redis](https://img.shields.io/badge/Redis-Upstash-red)
![Groq](https://img.shields.io/badge/AI-Groq-f55036)
![Vercel](https://img.shields.io/badge/Deployment-Vercel-success)

---

## 🌍 Live Demo

**Application:** https://medi-connect-eta-indol.vercel.app

---

## 🚀 Overview

Medi-Connect is a full-stack AI-driven healthcare platform that connects patients with verified doctors through intelligent discovery, real-time availability, and seamless appointment booking.

The platform goes beyond traditional clinic booking systems by introducing an **AI Booking Assistant** that understands patient symptoms, recommends suitable specialties, finds nearby doctors, and completes the full booking flow including slot selection and payment coordination.

Built with Next.js, MongoDB, Redis, and Groq API, the system ensures scalability, performance, and safe healthcare workflows.

---

## 🤖 AI Booking Assistant (Core Highlight)

Medi-Connect includes an AI-powered conversational assistant that simplifies the entire booking process:

**Flow:**
> Symptoms → Doctor Recommendation → Slot Selection → Payment → Confirmation

### 💬 Assistant Capabilities

- Understands user symptoms in natural language
- Suggests relevant medical specialties
- Recommends suitable doctors based on availability & context
- Shows **nearby doctors** based on user request
- Helps select available time slots
- Guides users through booking and payment flow
- Works as a conversational healthcare navigator

### 🧠 Example Interaction

> “Hi, I am your MediConnect booking assistant. Tell me your symptoms and I will suggest a suitable specialization, show doctors, and help you book an appointment.”

---

## ✨ Key Features

### 👤 Role-Based System
- Separate workflows for Patients and Doctors
- Secure authentication and session handling
- Doctors manage availability and consultation slots
- Patients discover and book appointments

---

### 🩺 Smart Doctor Discovery
- Search doctors by specialization and location
- Paginated listings for performance
- Optimized queries for fast filtering
- Supports “nearby doctor” discovery logic

---

### 🤖 AI-Powered Healthcare Intelligence
- Groq API-powered assistant for symptom understanding
- Smart specialty prediction from user input
- Context-aware doctor recommendations
- Conversational booking experience

---

### 📅 Advanced Appointment Engine
- Real-time slot availability system
- Prevents double booking via slot locking
- Payment-linked reservation system
- Automatic expiry of unpaid bookings
- Status tracking:
  - pending-payment
  - confirmed
  - completed
  - cancelled
  - expired

---

### 💳 Payment-Linked Slot Locking
- Slots reserved only after booking initiation
- Expiry system prevents ghost bookings
- Ensures fairness in high-demand slots

---

### ⚡ Performance & Scalability
- Redis caching for frequently accessed doctor data
- Rate limiting to prevent abuse and spam
- Optimized API routes for fast response times

---

### 🔐 Secure Authentication
- OAuth + credential-based login (NextAuth)
- Role-based access control (Patient / Doctor)
- Protected API routes and sessions

---

## 🧠 System Architecture

User Input (Chat / Search / AI Assistant)  
↓  
Authentication & Role Validation  
↓  
AI Booking Assistant (Groq API)  
↓  
Doctor Recommendation Engine  
↓  
Slot Availability & Booking System  
↓  
Payment Verification Layer  
↓  
Redis Rate Limiting + Cache  
↓  
MongoDB Persistence  
↓  
Response / Confirmation  

---

## 🛠️ Tech Stack

### Frontend
- Next.js 14 (App Router)
- React
- Tailwind CSS

### Backend
- Next.js API Routes
- Node.js serverless functions

### Database
- MongoDB Atlas

### Caching & Rate Limiting
- Redis (Upstash)

### AI Layer
- Groq API (Assistant + Recommendations)

### Authentication
- NextAuth.js

---

## ⚙️ Performance Highlights

- AI-driven symptom-to-doctor mapping
- Real-time appointment slot management
- Redis-based caching for fast doctor lookup
- Rate limiting for system protection
- Payment-aware booking flow
- Optimized pagination for doctor search
- Low-latency AI assistant responses

---

## 🎯 Key Engineering Problems Solved

- Converted unstructured symptom input into structured medical specialties
- Designed AI-assisted booking flow reducing user friction
- Prevented double booking using atomic slot locking
- Implemented payment-expiry logic for fairness
- Reduced backend load using Redis caching
- Built scalable doctor discovery system with pagination
- Integrated AI into transactional booking workflow

---

## 🚀 Local Development

```bash
git clone <repository-url>

cd medi-connect

npm install

npm run dev
