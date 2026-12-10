/**
 * The agreement line under sign-up buttons (email and Google). The links open in a new tab,
 * so reading the Terms never throws away a half-filled form.
 */
export function SignupConsent() {
  const link = "font-medium text-[#1877F2] underline decoration-[#1877F2]/30 underline-offset-2 hover:decoration-[#1877F2]";
  return (
    <p className="mt-2 text-center text-xs leading-relaxed text-gray-500">
      By signing up you agree to our{" "}
      <a href="/terms" target="_blank" rel="noopener" className={link}>Terms</a> and{" "}
      <a href="/privacy" target="_blank" rel="noopener" className={link}>Privacy Policy</a>.
    </p>
  );
}
