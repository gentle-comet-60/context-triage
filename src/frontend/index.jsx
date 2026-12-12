import React, { useEffect, useState } from "react";
import ForgeReconciler, {
  Heading,
  Lozenge,
  SectionMessage,
  Spinner,
  Stack,
  Text,
} from "@forge/react";
import { invoke } from "@forge/bridge";

const App = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    invoke("getTriage")
      .then(setData)
      .catch((e) => setError(e.message ?? "Failed to score this issue"));
  }, []);

  if (error) {
    return (
      <SectionMessage appearance="error" title="Context Triage">
        <Text>{error}</Text>
      </SectionMessage>
    );
  }
  if (!data) return <Spinner label="Scoring issue" />;

  return (
    <Stack space="space.100">
      <Heading size="medium">
        {data.band} · score {data.score}
      </Heading>
      <Lozenge>{data.issueKey}</Lozenge>
      <Text>Why this ranking:</Text>
      {data.reasons.length === 0 ? (
        <Text>No priority signals found.</Text>
      ) : (
        data.reasons.map((reason) => <Text key={reason}>• {reason}</Text>)
      )}
      <Text>Deterministic scoring. A triager can audit and override.</Text>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
