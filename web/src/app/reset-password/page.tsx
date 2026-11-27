import ResetPasswordForm from "./form";

// This page reads `searchParams` (the reset token), which can only be known
// at request time — opt out of static prerendering for this route.
export const instant = false;

// Server Component: `searchParams` is a PROMISE in Next 16 → must await it.
// We only read the token here and hand it to the client form component.
export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  const tokenValue = Array.isArray(token) ? token[0] : token;

  return <ResetPasswordForm token={tokenValue ?? ""} />;
}
