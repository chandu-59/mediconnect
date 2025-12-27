import React, { useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import "../styles/LoginPage.css";

export default function DoctorSignupPage() {
  const [name, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const { signupDoctor, loginDoctor } = useAuth(); // <-- add this to AuthContext
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await signupDoctor({
        first_name: name,
        last_name: lastName,
        email,
        password,
        phone,
      });
      setSuccess(true);
      //login after signup with the same credentials
      await loginDoctor(phone, password);
      navigate("/dashboard"); // redirect to doctor dashboard
    } catch (err) {
      setError("Signup failed. Please try again.");
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <h2 className="login-title">🩺 Doctor Signup</h2>

        {error && <p className="error-text">{error}</p>}
        {success && (<p style={{color:'green'}} className="success-text">Signup successful! Redirecting...</p>)}
        <form className="login-form" onSubmit={handleSubmit}>
          <input
            type="text"
            placeholder="👤 First Name"
            value={name}
            onChange={(e) => setFirstName(e.target.value)}
            required
          />

          <input
            type="text"
            placeholder="👤 Last Name"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            required
          />
          
          <input
            type="email"
            placeholder="📧 Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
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
            Sign Up
          </button>
        </form>

        <p className="signup-text">
          Already have an account?{" "}
          <a href="/doctor-login" className="signup-link">
            Log in
          </a>
        </p>
      </div>
    </div>
  );
}
