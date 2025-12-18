import React, { useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import "../styles/LoginPage.css";

export default function DoctorLoginPage() {
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const { loginDoctor } = useAuth(); // <-- make sure you add this in AuthContext
  const navigate = useNavigate();
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await loginDoctor(phone, password);
      navigate("/dashboard"); // doctor has a different dashboard
    } catch (err) {
      setError(err.message || "Login failed");
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <h2 className="login-title">🩺 Doctor Login</h2>

        {error && <p className="error-text">{error}</p>}

        <form className="login-form" onSubmit={handleSubmit}>
          <input
            type="phone"
            placeholder="📞 Phone Number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
          />
          <input
            type="password"
            placeholder="🔒 Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button type="submit" className="login-btn">
            Log In
          </button>
        </form>

        <p className="signup-text">
          Don’t have a doctor account?{" "}
          <a href="/doctor-signup" className="signup-link">
            Sign up
          </a>
        </p>

        <p className="signup-text">
          Trying to login as a patient{" "}
          <a href="/" className="signup-link">
            Login as Patient
          </a>
        </p>


      </div>
    </div>
  );
}
