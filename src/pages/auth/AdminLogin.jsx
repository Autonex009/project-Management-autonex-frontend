import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { authApi } from "../../services/api";
import RoleLoginView from "../../components/brand/RoleLoginView";
import { parseAuthError } from "../../utils/authErrors";
import { validateLoginForm, firstLoginError } from "../../utils/loginValidation";

const AdminLogin = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || "/admin/dashboard";

  const [formData, setFormData] = useState({ email: "", password: "" });
  const [error, setError] = useState(null);
  const [showPassword, setShowPassword] = useState(false);

  const loginMutation = useMutation({
    mutationFn: (credentials) =>
      authApi.login({ ...credentials, portal: "admin" }),
    onSuccess: (data) => {
      localStorage.setItem("user", JSON.stringify(data.user));
      localStorage.setItem("role", data.user.role);
      window.dispatchEvent(new Event("auth-change"));
      localStorage.removeItem("admin-sidebar-width");
      toast.success("Signed in successfully");
      navigate(from, { replace: true });
    },
    onError: (err) => {
      const { message } = parseAuthError(err);
      setError(message);
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setError(null);
    const { ok, errors } = validateLoginForm(formData);
    if (!ok) {
      setError(firstLoginError(errors));
      return;
    }
    loginMutation.mutate({
      email: formData.email.trim(),
      password: formData.password,
    });
  };

  return (
    <RoleLoginView
      portal="admin"
      email={formData.email}
      password={formData.password}
      onEmailChange={(e) => setFormData((f) => ({ ...f, email: e.target.value }))}
      onPasswordChange={(e) =>
        setFormData((f) => ({ ...f, password: e.target.value }))
      }
      showPassword={showPassword}
      onTogglePassword={() => setShowPassword((v) => !v)}
      onSubmit={handleSubmit}
      isPending={loginMutation.isPending}
      error={error}
    />
  );
};

export default AdminLogin;
