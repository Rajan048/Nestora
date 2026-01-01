# 🌍 Wanderlust

A full-stack **Wanderlust** web application inspired by **Airbnb**, built using **Node.js**, **Express.js**, and **MongoDB**.  
It allows users to explore travel listings, create their own listings, upload images, and share reviews through a modern and interactive interface.

---

## 🚀 Features

- 🔐 User authentication (Sign up / Login / Logout)
- 🏡 Create, edit, and delete travel listings
- 📸 Image upload using **Cloudinary**
- ⭐ Add and delete reviews
- 🛡️ Authorization (only owners can modify listings)
- 💬 Flash messages for better user experience
- 🎨 Server-side rendered UI using **EJS**
- 📱 Responsive design for desktop and mobile

---

## 🛠️ Tech Stack

| Technology | Purpose |
|-------------|----------|
| **Node.js** | Backend runtime |
| **Express.js** | Server framework |
| **MongoDB** | Database |
| **Mongoose** | MongoDB object modeling |
| **EJS** | Templating engine |
| **Bootstrap** | UI design and responsiveness |
| **Passport.js** | Authentication |
| **Cloudinary** | Image storage and management |

---

## 📂 Project Structure

```
wanderlust/
│
├── controllers/
├── routes/
├── models/
├── views/
├── public/
├── init/
├── classroom/
├── app.js
├── cloudConfig.js
└── README.md
```

---

## ⚙️ How to Run the Project

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-username/wanderlust.git
   ```

2. **Open the project folder**
   ```bash
   cd wanderlust
   ```

3. **Install dependencies**
   ```bash
   npm install
   ```

4. **Create a `.env` file**
   ```env
   CLOUD_NAME=your_cloudinary_name
   CLOUD_API_KEY=your_cloudinary_api_key
   CLOUD_API_SECRET=your_cloudinary_api_secret
   MONGO_URI=your_mongodb_url
   SESSION_SECRET=your_secret
   ```

5. **Start the server**
   ```bash
   node app.js
   ```

6. **Open in browser**
   ```
   http://localhost:3000
   ```

---

## 📜 License

This project is for **educational purposes only**.

---

## 👨‍💻 Author

**Rajan Saini**  
[LinkedIn](https://www.linkedin.com/in/rajansaini01/) | [GitHub](https://github.com/Rajan048)
