import React from "react";
import { Link } from "react-router-dom";

export default function Unauthorized() {
  return (
    <div className="container-sm text-center" style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
      <div className="card">
        <h2>🚫 You are not authorized to view this page.</h2>
        <Link to="/" className="btn btn-primary" style={{ display: "inline-flex" }}>
          Back to login
        </Link>
      </div>
    </div>
  );
}
