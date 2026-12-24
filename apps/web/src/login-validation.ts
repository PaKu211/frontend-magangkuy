export type AuthMode = "signin" | "signup";

export type AuthFormInput = {
  mode: AuthMode;
  fullName: string;
  email: string;
  password: string;
};

export type AuthFieldErrors = {
  fullName?: string;
  email?: string;
  password?: string;
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateAuthForm(input: AuthFormInput): AuthFieldErrors {
  const errors: AuthFieldErrors = {};
  const trimmedName = input.fullName.trim();
  const trimmedEmail = input.email.trim();

  if (input.mode === "signup") {
    if (!trimmedName) {
      errors.fullName = "Nama lengkap wajib diisi.";
    } else if (trimmedName.length < 3) {
      errors.fullName = "Nama lengkap minimal 3 karakter.";
    }
  }

  if (!trimmedEmail) {
    errors.email = "Email wajib diisi.";
  } else if (!emailPattern.test(trimmedEmail)) {
    errors.email = "Masukkan alamat email yang valid (contoh: nama@itts.ac.id).";
  }

  if (!input.password) {
    errors.password = "Kata sandi wajib diisi.";
  } else if (input.password.length < 8) {
    errors.password = "Kata sandi minimal 8 karakter.";
  } else if (input.mode === "signup" && !/[a-zA-Z]/.test(input.password)) {
    errors.password = "Gunakan kombinasi huruf dan angka agar lebih aman.";
  } else if (input.mode === "signup" && !/\d/.test(input.password)) {
    errors.password = "Tambahkan minimal satu angka pada kata sandi.";
  }

  return errors;
}

export function passwordStrength(password: string): {
  level: "empty" | "weak" | "medium" | "strong";
  label: string;
} {
  if (!password) return { level: "empty", label: "" };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^a-zA-Z0-9]/.test(password)) score += 1;
  if (score <= 2) return { level: "weak", label: "Lemah" };
  if (score <= 3) return { level: "medium", label: "Cukup" };
  return { level: "strong", label: "Kuat" };
}

export function hasAuthErrors(errors: AuthFieldErrors): boolean {
  return Boolean(errors.fullName || errors.email || errors.password);
}
