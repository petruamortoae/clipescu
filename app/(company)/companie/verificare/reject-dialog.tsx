"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { ruleLabel, RULES, type Rule, type VerdictRow } from "@/lib/review/rules";

type RejectDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  verdict: VerdictRow[];
  pending: boolean;
  onReject: (rule: Rule, reason: string) => void;
};

export function RejectDialog({ open, onOpenChange, verdict, pending, onReject }: RejectDialogProps) {
  // What the AI rejected, or what it had doubts about.
  const suspect =
    verdict.find((row) => row.pass === false) ?? verdict.findLast((row) => row.pass === null);
  const [rule, setRule] = useState<Rule>(suspect?.rule ?? "meaning");
  const [reason, setReason] = useState("");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            onReject(rule, reason);
          }}
        >
          <DialogHeader>
            <DialogTitle>Respingi clipul?</DialogTitle>
            <DialogDescription>Clipperul vede motivul și știe ce are de schimbat.</DialogDescription>
          </DialogHeader>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Regula încălcată
            <select
              value={rule}
              onChange={(event) => setRule(event.target.value as Rule)}
              className="h-11 rounded-xl border border-border bg-bg px-3 text-base font-normal"
            >
              {RULES.map((code) => (
                <option key={code} value={code}>
                  {ruleLabel(verdict.find((row) => row.rule === code) ?? { rule: code })}
                </option>
              ))}
            </select>
          </label>
          {(rule === "meaning" || rule === "banned") && (
            <p className="text-sm text-warn">Clipperul pierde 100 de puncte pentru această regulă.</p>
          )}
          <label className="flex flex-col gap-2 text-sm font-medium">
            Motivul
            <Textarea
              required
              minLength={10}
              maxLength={300}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="De exemplu: la secunda 12 ai tăiat începutul frazei."
              className="font-normal"
            />
          </label>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Renunță
            </Button>
            <Button type="submit" disabled={pending || reason.trim().length < 10}>
              Respinge clipul
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
