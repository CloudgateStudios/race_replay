import { ImageResponse } from "next/og";
import { careerStats } from "@/lib/career";
import { netLabel, yearsLabel } from "@/lib/formatting";
import { OgCard } from "@/lib/og-card";
import { loadOgFonts } from "@/lib/og-fonts";
import { getProfile } from "@/lib/profiles";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function Image({ params }: Props) {
  const { id } = await params;
  const profile = await getProfile(id);
  const stats = careerStats(profile?.appearances ?? []);
  const net = stats.net ?? 0;

  return new ImageResponse(
    <OgCard
      eyebrow="Race results"
      title={profile?.displayName ?? "Athlete not found"}
      stats={
        profile
          ? [
              { label: "Races", value: String(stats.races) },
              { label: "Years", value: yearsLabel(stats.years) },
              ...(stats.net == null
                ? []
                : [
                    {
                      label: "Net Passes",
                      value: netLabel(net),
                      color: net > 0 ? "#22c55e" : net < 0 ? "#ef4444" : "#ffffff",
                    },
                  ]),
            ]
          : []
      }
    />,
    { ...size, fonts: await loadOgFonts() }
  );
}
