import React, { use, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import "../styles/LoginPage.css"; // ✅ reuse same styles

export default function SignupPage() {
  const navigate = useNavigate();
  const [name, setFirstName] = useState("");
    const [lastName, setLastName] = useState("");
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const {signup} = useAuth();



  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await signup({first_name: name,
        last_name: lastName,
        email,
        password,
        phone,}
      );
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
          <Link to="/" className="signup-link">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
