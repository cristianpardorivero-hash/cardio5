"use client";

import * as React from "react";
import type { Patient } from "@/lib/types";
import { getAvatarById } from "@/lib/placeholder-images";
import Image from "next/image";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { User, Cake, AlertTriangle, Activity, Biohazard, Cigarette, Sofa, PersonStanding, FlaskConical } from "lucide-react";
import { AttentionCard } from "./patient-profile";
import { RiskAnalysis } from "./risk-analysis";

type PatientHistoryProps = {
  attentions: Patient[];
};

function InfoItem({
  icon: Icon,
  label,
  value,
  unit,
}: {
  icon: React.ElementType;
  label: string;
  value?: string | number;
  unit?: string;
}) {
  return (
    <div className="flex items-center gap-4">
      <Icon className="h-5 w-5 text-muted-foreground" />
      <div className="flex-1">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="font-medium">
          {value ?? 'N/A'} {value ? unit : ''}
        </p>
      </div>
    </div>
  );
}

export function PatientHistory({ attentions }: PatientHistoryProps) {
  const latestAttention = attentions[0];
  const avatar = getAvatarById(latestAttention.avatarId);

  const conditionBadges = [
    { condition: latestAttention.diabetes, label: 'Diabetes', icon: Biohazard },
    { condition: latestAttention.hipertension, label: 'Hipertensión', icon: Activity },
    { condition: latestAttention.tabaquismo, label: 'Tabaquismo', icon: Cigarette },
    { condition: latestAttention.sedentarismo, label: 'Sedentarismo', icon: Sofa },
    { condition: latestAttention.obesidad, label: 'Obesidad', icon: PersonStanding },
    { condition: latestAttention.dislipidemia, label: 'Dislipidemia', icon: FlaskConical },
  ].filter(b => b.condition);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="lg:col-span-4 xl:col-span-3 space-y-6">
        {/* Patient Summary Card */}
        <Card className="sticky top-20">
          <CardHeader className="items-center text-center">
            {avatar && (
              <Image
                src={avatar.imageUrl}
                alt={`Avatar de ${latestAttention.nombre}`}
                width={96}
                height={96}
                className="rounded-full"
                data-ai-hint={avatar.imageHint}
              />
            )}
            <CardTitle className="text-2xl">{latestAttention.nombre}</CardTitle>
            <CardDescription>{latestAttention.diagnostico1 || 'Sin diagnóstico principal'}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <InfoItem icon={User} label="Sexo" value={latestAttention.sexo} />
            <InfoItem icon={Cake} label="Edad" value={latestAttention.edadAnos} unit="años" />
            <Separator />
            <div className="space-y-2">
                <h4 className="text-sm font-medium text-muted-foreground">Condiciones de Base</h4>
                <div className="flex flex-wrap gap-2">
                    {conditionBadges.length > 0 ? (
                        conditionBadges.map(badge => (
                            <Badge key={badge.label} variant="secondary" className="gap-1.5 pl-1.5">
                                <badge.icon className="h-3.5 w-3.5" />
                                {badge.label}
                            </Badge>
                        ))
                    ) : (
                      <p className="text-sm text-muted-foreground">Ninguna registrada</p>
                    )}
                </div>
            </div>
            <Separator />
             <div className="space-y-4 pt-2">
                <h4 className="font-semibold flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-destructive" />
                    Análisis de Riesgo IA
                </h4>
                <p className="text-xs text-muted-foreground">Analice los datos de la última atención para identificar factores de riesgo.</p>
                <RiskAnalysis patient={latestAttention} />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Attentions Timeline */}
      <div className="lg:col-span-8 xl:col-span-9 space-y-6">
         <h2 className="text-xl font-bold">Historial de Atenciones ({attentions.length})</h2>
         {attentions.map((attention) => (
             <AttentionCard key={attention.docId} patient={attention} />
         ))}
      </div>
    </div>
  );
}
