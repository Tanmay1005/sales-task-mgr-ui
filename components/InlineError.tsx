interface InlineErrorProps {
  message: string;
}

export function InlineError({ message }: InlineErrorProps) {
  if (!message) return null;
  return (
    <p role="alert" aria-live="assertive" className="mt-1 text-sm text-red-600">
      {message}
    </p>
  );
}
