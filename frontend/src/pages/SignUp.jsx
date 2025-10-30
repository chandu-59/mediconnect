import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Api } from "../api/api";
import "../styles/LoginPage.css"; // ✅ reuse same styles

export default function SignupPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    phone: "",
    password: ""
  });
  const [error, setError] = useState("");

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await Api.signup(form);
      alert("Signup successful! Please log in.");
      navigate("/");
    } catch (err) {
      setError("Signup failed: " + err.message);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <h2 className="login-title">📝 Patient Signup</h2>

        {error && <p className="error-text">{error}</p>}

        <form className="login-form" onSubmit={handleSubmit}>
          <input
            name="name"
            type="text"
            placeholder="👤 Full Name"
            value={form.name}
            onChange={handleChange}
            required
          />
          <input
            name="phone"
            type="text"
            placeholder="📱 Phone Number"
            value={form.phone}
            onChange={handleChange}
            required
          />
          <input
            name="password"
            type="password"
            placeholder="🔒 Password"
            value={form.password}
            onChange={handleChange}
            required
          />
          <button type="submit" className="login-btn">
            Sign Up
          </button>
        </form>

        <p className="signup-text">
          Already have an account?{" "}
          <Link to="/" className="signup-link">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
