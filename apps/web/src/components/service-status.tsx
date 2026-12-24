export type ServiceStatusProps = Readonly<{ available: boolean }>;

export function ServiceStatus({ available }: ServiceStatusProps) {
  return (
    <p role="status">
      {available ? "All systems are available." : "Some systems are temporarily unavailable."}
    </p>
  );
}
