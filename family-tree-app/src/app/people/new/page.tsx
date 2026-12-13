"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PersonForm } from "@/components/PersonForm";
import { Shell } from "@/components/ui";
import { addPerson, AppConfig, getSessionUser, loadConfig } from "@/lib/data";

export default function NewPersonPage() {
  const router = useRouter();
  const [config, setConfig] = useState<AppConfig | null>(null);

  useEffect(() => {
    loadConfig().then(async (cfg) => {
      setConfig(cfg);
      const session = await getSessionUser(cfg);
      if (!session) router.replace("/sign-in");
    });
  }, [router]);

  return (
    <Shell title="Add person">
      <p className="mb-4 text-sm text-[var(--muted)]">
        Required: full name, gender, living or deceased. You enter every person —
        nothing is invented.
      </p>
      {config && (
        <PersonForm
          submitLabel="Save person"
          onCancel={() => router.back()}
          onSubmit={async (values) => {
            const person = await addPerson(config, values);
            router.replace(`/people/${person.id}`);
          }}
        />
      )}
    </Shell>
  );
}
