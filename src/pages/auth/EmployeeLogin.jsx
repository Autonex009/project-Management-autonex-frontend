import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { authApi } from "../../services/api";
import RoleLoginView from "../../components/brand/RoleLoginView";
import { parseAuthError } from "../../utils/authErrors";
import { validateLoginForm, firstLoginError } from "../../utils/loginValidation";

const EmployeeLogin = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [invalidField, setInvalidField] = useState(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: "" }));
    if (serverError) setServerError("");
    if (invalidField === name) setInvalidField(null);
  };

  const loginMutation = useMutation({
    mutationFn: (creds) => authApi.login({ ...creds, portal: "employee" }),
    onSuccess: (data) => {
      localStorage.setItem("user", JSON.stringify(data.user));
      localStorage.setItem("role", data.user.role);
      localStorage.removeItem("employee-sidebar-width");
      window.dispatchEvent(new Event("auth-change"));
      toast.success("Signed in successfully");
      const destination =
        location.state?.from?.pathname || "/employee/dashboard";
      navigate(destination, { replace: true });
    },
    onError: (err) => {
      const { message, field } = parseAuthError(err);
      setServerError(message);
      setInvalidField(field);
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    const { ok, errors: newErrors } = validateLoginForm(formData);
    setErrors(newErrors);
    if (!ok) {
      setServerError(firstLoginError(newErrors));
      return;
    }
    setServerError("");
    loginMutation.mutate({
      email: formData.email,
      password: formData.password,
    });
  };

  const displayError =
    serverError || (Object.keys(errors).length ? firstLoginError(errors) : null);

  return (
    <RoleLoginView
      portal="employee"
      email={formData.email}
      password={formData.password}
      onEmailChange={handleChange}
      onPasswordChange={handleChange}
      showPassword={showPassword}
      onTogglePassword={() => setShowPassword((v) => !v)}
      onSubmit={handleSubmit}
      isPending={loginMutation.isPending}
      error={displayError}
      emailInvalid={invalidField === "email" || Boolean(errors.email)}
      passwordInvalid={invalidField === "password" || Boolean(errors.password)}
    />
  );
};

export default EmployeeLogin;
