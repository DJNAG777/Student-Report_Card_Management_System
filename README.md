# 🎓 Student Report Card Management System

The Student Report Card Management System is a full-stack application designed to help faculty members quickly search and access student academic results. The system extracts structured data from grade card PDFs using OCR and stores it in a database for fast retrieval through a simple web interface.

---

## 📌 Project Overview

This repository contains a complete implementation of a student report card management system with the following components:

- **Backend:** Node.js, Express.js, MongoDB (Mongoose)
- **OCR Engine:** Python script using PyMuPDF to extract structured data from grade card PDFs
- **Frontend:** `index.html` providing login/signup, PDF upload, and search interface

The primary goal of the project is to allow faculty to **search student results easily** without manually browsing multiple PDF files.

---

## 🚀 Features

- Single and bulk upload of grade card PDFs  
- OCR-based extraction of:
  - Student name  
  - Roll number  
  - Discipline  
  - SPI and CPI  
  - Semester-wise subject details  
- Centralized storage of extracted data in MongoDB  
- Faculty-friendly search interface  
- Admin and Faculty role-based access  
- JWT-based authentication  
- PDF preview for verification  

---

## 🏗 Architecture

The project follows a **Service-Oriented Architecture (SOA)**:

- **Frontend Service** – User interface for Admin and Faculty  
- **Backend API Service** – Node.js + Express for routing, authentication, and orchestration  
- **OCR Service** – Python (PyMuPDF) for extracting academic data from PDFs  
- **NLP Service (Optional)** – Local LLM via Ollama for natural language queries  
- **Database Service** – MongoDB for storing student records  

Each service works independently and communicates through APIs.

---


---

## ⚙️ Quick Start

### 1️⃣ Prerequisites
- Node.js (v16+ recommended)
- MongoDB (running locally)
- Python 3
- pip (Python package manager)

---

### 2️⃣ Start MongoDB
Make sure MongoDB is running locally:


---

### 3️⃣ Backend Setup
cd backend
npm install
npm start


---

### 4️⃣ Python OCR Setup
cd python_ocr
pip install pymupdf pillow pytesseract


---

## 🔍 How the System Works

1. Admin or Faculty logs in  
2. Grade card PDFs are uploaded (single or bulk)  
3. Backend sends PDFs to Python OCR service  
4. OCR extracts structured academic data  
5. Extracted data is stored in MongoDB  
6. Faculty searches student results using the web interface  
7. Results and original PDFs are displayed instantly  

---

## 🧠 Natural Language Search (Optional)

The system attempts to use a local **Ollama LLM** for natural language queries such as:

- `Show CSE students of 2022 batch`
- `Get SPI of Rahul`
- `Show semester 5 subjects of Harinarayan`

If Ollama is not running, the NLP-based search will fail gracefully (fallback not implemented in this basic scaffold).

To enable NLP search:


---

## 🔍 How the System Works

1. Admin or Faculty logs in  
2. Grade card PDFs are uploaded (single or bulk)  
3. Backend sends PDFs to Python OCR service  
4. OCR extracts structured academic data  
5. Extracted data is stored in MongoDB  
6. Faculty searches student results using the web interface  
7. Results and original PDFs are displayed instantly  

---

## 🧠 Natural Language Search (Optional)

The system attempts to use a local **Ollama LLM** for natural language queries such as:

- `Show CSE students of 2022 batch`
- `Get SPI of Rahul`
- `Show semester 5 subjects of Harinarayan`

If Ollama is not running, the NLP-based search will fail gracefully (fallback not implemented in this basic scaffold).

To enable NLP search:


---

## 👥 User Roles

### Admin
- Upload grade cards
- Manage faculty accounts
- Access all student records

### Faculty
- Upload grade cards
- Search student results
- View extracted data and PDFs

---

