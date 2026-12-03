export function validateLogin(input: { identifier: string; password: string }): string | null {
  return input.identifier.trim() && input.password
    ? null
    : 'ایمیل یا شمارهٔ همراه و گذرواژه را وارد کنید.';
}

export function validateRegistration(input: {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  confirmation: string;
}): string | null {
  if (input.fullName.trim().length < 2) return 'نام باید دست‌کم دو نویسه باشد.';
  if (!input.email.trim() && !input.phone.trim()) return 'ایمیل یا شمارهٔ همراه را وارد کنید.';
  if (input.password.length < 12) return 'گذرواژه باید دست‌کم ۱۲ نویسه باشد.';
  if (input.password !== input.confirmation) return 'تکرار گذرواژه با گذرواژه یکسان نیست.';
  return null;
}
