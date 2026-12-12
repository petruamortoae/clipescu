import { Card } from "@/components/ui/card";
import { quantity } from "../campaign-card";
import type { Campaign } from "../data";

export function Rules({ campaign }: { campaign: Campaign }) {
  const { artist_name: artist, track_title: track, daily_submission_cap: dailyCap } = campaign;
  const rate = quantity(campaign.rate_per_1k_ron, "leu", "lei");
  const threshold = quantity(campaign.min_views_threshold, "vizualizare verificată", "vizualizări verificate");
  const cap = quantity(campaign.max_paid_views_per_clip, "vizualizare", "vizualizări");

  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <Card className="sm:p-6">
        <h2 className="text-xl font-bold">Cele 7 reguli ale clipului</h2>
        <ol className="list-decimal space-y-3 pl-5 leading-relaxed marker:font-bold marker:text-primary">
          <li>{campaign.allows_original
            ? <>Folosește materialul video din această campanie sau filmează un <strong>clip original</strong> în care se aude {track ? <>piesa „{track}”</> : "muzica artistului"}.</>
            : "Folosește materialul video din această campanie."}</li>
          <li>Montează clipul pe verticală, cu o durată între 15 și 60 de secunde.</li>
          <li>Menționează în descriere artistul <strong>{artist}</strong>{track ? <> și piesa <strong>„{track}”</strong></> : " și titlul piesei, dacă există"}.</li>
          <li>Adaugă <strong>#ad</strong> sau <strong>#publicitate</strong> în descriere.</li>
          <li>Păstrează sensul spuselor artistului, inclusiv atunci când scurtezi o replică.</li>
          <li>Evită alte mărci, politica și atacurile la persoană, atât în clip, cât și în descriere.</li>
          <li>Nu refolosi peste 80% din secvența unui clip deja aprobat pentru tine în această campanie.</li>
        </ol>
      </Card>
      <Card className="leading-relaxed sm:p-6">
        <h2 className="text-xl font-bold">Vizualizări plătite</h2>
        <p>Sub pragul de <strong>{threshold}</strong>, clipul nu aduce bani.
          Când atingi pragul, se iau în calcul toate vizualizările verificate, de la prima până la plafonul de <strong>{cap}</strong> pe clip.</p>
        <p>Împarți numărul de vizualizări plătite la 1.000 și înmulțești cu tariful de <strong>{rate}</strong>.
          În această demonstrație plățile sunt simulate.</p>
        <p>Primești o singură dată {quantity(campaign.campaign_points, "punct", "puncte")} pentru fiecare clip aprobat care atinge pragul.</p>
        <p>Plata se blochează pentru verificare dacă aprecierile, comentariile și distribuirile însumează sub 0,5% din vizualizări
          sau dacă apar peste 20.000 de vizualizări noi fără interacțiuni noi. Aceste vizualizări nu intră în calcul cât timp plata este blocată.</p>
        <h3 className="border-t border-border pt-4 font-bold">Limita zilnică</h3>
        <p>Poți încărca {quantity(dailyCap, "clip", "clipuri")} pe zi în această campanie.
          La nivelurile Aur și Platină, limita este de {quantity(dailyCap + 2, "clip", "clipuri")}.
          Ziua se schimbă la miezul nopții, ora Bucureștiului.</p>
      </Card>
    </div>
  );
}
