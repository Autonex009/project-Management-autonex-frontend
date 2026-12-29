/* eslint-disable react/prop-types */
import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle, Award, Camera, Check, CheckCircle2, ChevronRight, Clock, Copy, Download, FileText, HelpCircle, Keyboard, Lightbulb,
  Percent, Plus, RefreshCw, Send, Settings2, ShieldCheck, Shuffle, Tag, Target, Trash2, X,
} from "lucide-react";
import toast from "react-hot-toast";
import { assessmentApi } from "../../services/api";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import Drawer from "../ui/Drawer";
import Field from "../ui/Field";
import IconButton from "../ui/IconButton";
import Toggle from "../ui/Toggle";
import { downloadTemplate, newId, readQuestions } from "./questionSheet";
import { plural } from "./trainingStyles";

const MAX_OPTIONS = 6;
const letter = (i) => String.fromCharCode(65 + i);
const clamp = (value, low, high, fallback) => Math.max(low, Math.min(high, Number(value) || fallback));
const countWords = (text) => String(text || "").trim().split(/\s+/).filter(Boolean).length;

const emptyQuestion = () => ({
  question_id: newId("q"),
  question: "",
  options: ["", "", "", ""],
  correct_index: 0,
  marks: 1,
  explanation: "",
});
const emptyGroup = (n) => ({ category_id: newId("cat"), name: `Group ${n}`, description: "", pick_count: 1, questions: [emptyQuestion()] });

/** The saved question groups, with every field filled in. */
function groupsFrom(config) {
  const saved = Array.isArray(config?.categories) ? config.categories : [];
  if (saved.length === 0) return [emptyGroup(1)];
  return saved.map((g, i) => ({
    category_id: g.category_id || newId("cat"),
    name: g.name || `Group ${i + 1}`,
    description: g.description || "",
    pick_count: Math.max(1, Number(g.pick_count ?? 1)),
    questions: (g.questions || []).map((q) => {
      const options = Array.isArray(q.options) && q.options.length >= 2 ? q.options.map((o) => String(o ?? "")) : ["", "", "", ""];
      const correct = Number(q.correct_index ?? 0);
      return {
        question_id: q.question_id || newId("q"),
        question: q.question || "",
        options,
        correct_index: Number.isInteger(correct) && correct >= 0 && correct < options.length ? correct : 0,
        marks: Number(q.marks ?? 1) > 0 ? Number(q.marks) : 1,
        explanation: q.explanation || "",
      };
    }),
  }));
}

/** The first thing that stops the test from being published: { text, group, question }. */
function firstProblem(groups) {
  const seen = new Set();
  for (const [gi, g] of groups.entries()) {
    const name = g.name.trim() || `Group ${gi + 1}`;
    const pick = Number(g.pick_count || 0);
    if (!g.name.trim()) return { text: `Group ${gi + 1} needs a name`, group: gi };
    if (pick < 1) return { text: `${name} must show at least 1 question`, group: gi };
    if (g.questions.length < pick) return { text: `${name} needs ${plural(pick - g.questions.length, "more question", "more questions")}`, group: gi };
    for (const [qi, q] of g.questions.entries()) {
      if (seen.has(q.question_id)) return { text: `${name} Q${qi + 1} is in the test twice`, group: gi, question: qi };
      seen.add(q.question_id);
      if (!q.question.trim()) return { text: `${name} Q${qi + 1} has no question`, group: gi, question: qi };
      if (q.options.some((o) => !o.trim())) return { text: `${name} Q${qi + 1} has an empty option`, group: gi, question: qi };
    }
  }
  return null;
}

const card = "rounded-2xl border border-line bg-white";

function FileButton({ onFile, className, children }) {
  return (
    <label className={`flex h-[34px] cursor-pointer items-center justify-center gap-2 rounded-lg border text-[12.5px] font-semibold transition-colors focus-within:ring-[3px] focus-within:ring-brand/20 ${className}`}>
      {children}
      <input
        type="file"
        accept=".xlsx,.xls,.csv"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onFile(file);
        }}
      />
    </label>
  );
}

function QuestionEditor({ question: q, number, onChange, onDuplicate, onDelete }) {
  const setOption = (i, text) => onChange({ options: q.options.map((o, oi) => (oi === i ? text : o)) });
  const removeOption = (i) =>
    onChange({
      options: q.options.filter((_, oi) => oi !== i),
      correct_index: q.correct_index === i ? 0 : q.correct_index > i ? q.correct_index - 1 : q.correct_index,
    });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-[13.6px] font-semibold text-ink">Question {number}</h4>
        <div className="flex items-center gap-[7px]">
          <label className="flex items-center gap-[7px] text-[12.5px] font-semibold text-ink">
            <Award className="h-[14px] w-[14px] text-[#C46A00]" strokeWidth={2} aria-hidden="true" />
            Marks
            <input type="number" min={0.5} step={0.5} value={q.marks} onChange={(e) => onChange({ marks: e.target.value })} className="input !h-[34px] !w-14" />
          </label>
          <Button variant="outline" className="!px-3" onClick={onDuplicate}>
            <Copy className="h-[14px] w-[14px] text-brand" strokeWidth={2} aria-hidden="true" />
            Duplicate
          </Button>
          {onDelete && <IconButton icon={Trash2} variant="reject" label="Delete question" onClick={onDelete} />}
        </div>
      </div>

      <Field label="Question" icon={HelpCircle} htmlFor="question-text">
        <textarea id="question-text" rows={2} className="input" placeholder="Type the question" value={q.question} onChange={(e) => onChange({ question: e.target.value })} />
      </Field>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-[7px] text-[12.5px] font-semibold text-ink">
            <CheckCircle2 className="h-[14px] w-[14px] text-[#0B7D62]" strokeWidth={2} aria-hidden="true" />
            Answer choices <span className="font-normal text-muted">Select the correct one</span>
          </p>
          {q.options.length < MAX_OPTIONS && (
            <Button variant="outline" size="sm" className="!text-[12.5px] !text-brand-dark" onClick={() => onChange({ options: [...q.options, ""] })}>
              <Plus className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
              Add option
            </Button>
          )}
        </div>
        <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Correct answer">
          {q.options.map((text, i) => {
            const correct = q.correct_index === i;
            return (
              <div
                key={i}
                className={`group flex h-[43px] items-center gap-2.5 rounded-[10px] border px-[14px] focus-within:ring-[3px] focus-within:ring-brand/20 ${
                  correct ? "border-[#0B7D62] bg-emerald-50" : "border-line bg-white"
                }`}
              >
                <input
                  type="radio"
                  name={`correct-${q.question_id}`}
                  checked={correct}
                  onChange={() => onChange({ correct_index: i })}
                  aria-label={`Option ${letter(i)} is correct`}
                  style={{ accentColor: "#0B7D62" }}
                  className="h-4 w-4 shrink-0 cursor-pointer"
                />
                <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-md text-[12.5px] font-bold ${correct ? "bg-[#0B7D62] text-white" : "bg-surface-head text-ink"}`}>
                  {letter(i)}
                </span>
                <input
                  value={text}
                  onChange={(e) => setOption(i, e.target.value)}
                  placeholder={`Option ${letter(i)}`}
                  aria-label={`Option ${letter(i)}`}
                  title={text}
                  className={`min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none placeholder:text-faint ${correct ? "font-semibold" : ""}`}
                />
                {q.options.length > 2 && (
                  <button
                    type="button"
                    aria-label={`Remove option ${letter(i)}`}
                    title="Remove option"
                    onClick={() => removeOption(i)}
                    className="grid h-6 w-6 shrink-0 cursor-pointer place-items-center rounded-md text-muted opacity-0 hover:bg-rose-50 hover:text-[#A3142D] focus-visible:opacity-100 group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
                  >
                    <X className="h-[13px] w-[13px]" strokeWidth={2} aria-hidden="true" />
                  </button>
                )}
                {correct && (
                  <Badge tone="green" icon={Check} className="shrink-0">
                    Correct
                  </Badge>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-2 rounded-[10px] border border-[#EBC06A] bg-[#FFF8E8] p-[13px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="question-notes" className="flex items-center gap-[7px] text-[12.5px] font-semibold text-ink">
            <Lightbulb className="h-[14px] w-[14px] text-[#C46A00]" strokeWidth={2} aria-hidden="true" />
            Explanation and evaluator notes
          </label>
          <span className="text-[11.5px] text-[#8F5200]">Never shown to candidates</span>
        </div>
        <input id="question-notes" className="input" placeholder="Why this answer is correct" value={q.explanation} onChange={(e) => onChange({ explanation: e.target.value })} />
      </div>
    </div>
  );
}

/** Edits a test's rules and questions. Remount it (key) to open another test. */
export default function EditTestDrawer({ test, onClose }) {
  const queryClient = useQueryClient();
  const config = test.test_config || {};
  const typing = test.test_type === "typing";
  const live = test.status === "published";

  const [rules, setRules] = useState({
    title: test.title || "",
    description: test.description || "",
    minutes: test.duration_minutes ?? 20,
    pass: test.passing_score != null ? String(test.passing_score) : typing ? "" : "70",
    attempts: test.max_attempts ?? 1,
    switches: test.proctoring_config?.max_tab_switches ?? 3,
    camera: test.proctoring_config?.require_camera ?? true,
    shuffleQuestions: config.shuffle_questions ?? true,
    shuffleOptions: config.shuffle_options ?? true,
    passage: config.passage_text || "",
    wpm: config.target_wpm ?? 40,
    accuracy: config.min_accuracy_percent ?? 90,
  });
  const [groups, setGroups] = useState(() => (typing ? [] : groupsFrom(config)));
  const [at, setAt] = useState({ group: 0, question: 0 });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [error, setError] = useState("");
  const set = (patch) => setRules((r) => ({ ...r, ...patch }));

  const words = countWords(rules.passage);
  const issue = useMemo(() => {
    if (!typing) return firstProblem(groups);
    if (words < 20) return { text: `The passage needs ${plural(20 - words, "more word", "more words")}` };
    return Number(rules.wpm) > 0 && Number(rules.accuracy) > 0 ? null : { text: "Set a target speed and accuracy" };
  }, [typing, groups, words, rules.wpm, rules.accuracy]);

  const total = groups.reduce((n, g) => n + g.questions.length, 0);
  const shown = groups.reduce((n, g) => n + Math.max(0, Number(g.pick_count) || 0), 0);
  const group = groups[at.group];
  const last = group ? group.questions.length - 1 : -1;
  const index = Math.min(at.question, last);
  const question = group?.questions[index];
  const short = group && group.questions.length < Math.max(1, Number(group.pick_count) || 1);

  const changeGroup = (patch) => setGroups((old) => old.map((g, i) => (i === at.group ? { ...g, ...patch } : g)));
  const setQuestions = (questions, next) => {
    changeGroup({ questions });
    setAt({ group: at.group, question: Math.max(0, next) });
  };
  const openGroup = (i) => {
    setAt({ group: i, question: 0 });
    setSettingsOpen(false);
  };
  const addGroup = () => {
    setGroups([...groups, emptyGroup(groups.length + 1)]);
    setAt({ group: groups.length, question: 0 });
    setSettingsOpen(true);
  };
  const removeGroup = () => {
    setGroups(groups.filter((_, i) => i !== at.group));
    openGroup(Math.max(0, at.group - 1));
  };
  const duplicate = () => {
    const copy = { ...question, question_id: newId("q"), options: [...question.options] };
    setQuestions([...group.questions.slice(0, index + 1), copy, ...group.questions.slice(index + 1)], index + 1);
    toast.success("Question duplicated");
  };

  const importFile = async (file, intoCurrent) => {
    try {
      const found = await readQuestions(file);
      if (!found) {
        toast.error("The spreadsheet is empty");
        return;
      }
      if (found.length === 0) {
        toast.error("No questions found. Each row needs a question, option_a and option_b.");
        return;
      }
      setGroups((old) => {
        const next = old.map((g) => ({ ...g, questions: [...g.questions] }));
        found.forEach(({ group: name, question: q }) => {
          let target = intoCurrent ? next[at.group] : next.find((g) => g.name.toLowerCase() === name.toLowerCase());
          if (!target) {
            target = { category_id: newId("cat"), name, description: "", pick_count: 1, questions: [], fresh: true };
            next.push(target);
          }
          target.questions.push(q);
        });
        // A group made by the import shows up to three of its questions.
        return next.map(({ fresh, ...g }) => (fresh ? { ...g, pick_count: Math.min(3, g.questions.length) } : g));
      });
      toast.success(`Imported ${plural(found.length, "question")}`);
    } catch {
      toast.error("Could not read this file");
    }
  };

  const mutation = useMutation({
    mutationFn: ({ payload }) => assessmentApi.update(test.id, payload),
    onSuccess: (updated, { status }) => {
      queryClient.setQueryData(["assessments"], (old) => {
        if (!Array.isArray(old)) return old;
        return old.some((a) => a.id === updated.id) ? old.map((a) => (a.id === updated.id ? updated : a)) : [updated, ...old];
      });
      toast.success(status !== "published" ? "Draft saved" : live ? "Published assessment updated" : "Assessment saved and published");
      onClose();
    },
    onError: (err) => {
      const detail = err?.response?.data?.detail;
      const message = typeof detail === "string" ? detail : "Could not save the assessment.";
      setError(message);
      toast.error(message);
    },
  });

  const save = (status) => {
    if (rules.title.trim().length < 2) {
      setError("The title needs at least 2 characters.");
      return;
    }
    setError("");
    const payload = {
      title: rules.title.trim(),
      description: rules.description.trim() || null,
      duration_minutes: clamp(rules.minutes, 1, 240, 20),
      max_attempts: clamp(rules.attempts, 1, 10, 1),
      passing_score: rules.pass.trim() === "" ? (typing ? null : 70) : Math.max(0, Math.min(100, Number(rules.pass))),
      status,
      proctoring_config: { require_camera: rules.camera, max_tab_switches: clamp(rules.switches, 1, 99, 99) },
      test_config: typing
        ? {
            passage_text: rules.passage.trim(),
            target_wpm: Math.max(1, Number(rules.wpm) || 40),
            min_accuracy_percent: clamp(rules.accuracy, 1, 100, 90),
          }
        : {
            mode: "category_pooled",
            shuffle_questions: rules.shuffleQuestions,
            shuffle_options: rules.shuffleOptions,
            categories: groups.map((g) => ({
              category_id: g.category_id,
              name: g.name.trim(),
              description: g.description.trim() || undefined,
              pick_count: Math.max(1, Number(g.pick_count) || 1),
              questions: g.questions.map((q) => ({
                question_id: q.question_id,
                question: q.question.trim(),
                options: q.options.map((o) => o.trim()),
                correct_index: q.correct_index,
                marks: Math.max(0.5, Number(q.marks) || 1),
                ...(q.explanation.trim() ? { explanation: q.explanation.trim() } : {}),
              })),
            })),
          },
    };
    mutation.mutate({ payload, status });
  };

  const input = (key, props) => <input id={`rule-${key}`} className="input" value={rules[key]} onChange={(e) => set({ [key]: e.target.value })} {...props} />;
  const number = (key, min, max, props) => input(key, { type: "number", min, max, ...props });

  return (
    <Drawer
      isOpen
      onClose={onClose}
      icon={ShieldCheck}
      title="Configure assessment"
      width={992}
      bodyClassName="flex flex-col gap-[13px] !bg-[#F4F5F9] p-4 sm:px-[22px]"
      badge={
        <>
          <Badge tone={live ? "green" : "amber"}>{live ? "Published" : "Draft"}</Badge>
          {issue ? (
            <button
              type="button"
              title="Show it"
              className="max-w-full cursor-pointer rounded-full"
              onClick={() => {
                if (issue.group === undefined) return;
                setAt({ group: issue.group, question: issue.question || 0 });
                setSettingsOpen(issue.question === undefined);
              }}
            >
              <Badge tone="amber" icon={AlertTriangle}>
                <span className="truncate">{issue.text}</span>
              </Badge>
            </button>
          ) : (
            <Badge tone="brand" icon={CheckCircle2}>
              {typing ? plural(words, "word") : plural(shown, "question")}, ready to publish
            </Badge>
          )}
        </>
      }
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <p className="text-[12px] text-muted">Saved as a new version. Tests already started keep their questions.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="!min-h-[37px] !px-3" disabled={mutation.isPending} onClick={onClose}>
              Cancel
            </Button>
            <Button variant="outline" className="!min-h-[37px] !px-3" disabled={mutation.isPending} onClick={() => save("draft")}>
              {live ? "Revert to draft" : "Save draft"}
            </Button>
            <Button className="!min-h-[37px] !px-3" isLoading={mutation.isPending} loadingText="Saving..." onClick={() => save("published")}>
              <Send className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
              {live ? "Save published changes" : "Save and publish"}
            </Button>
          </div>
        </div>
      }
    >
      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-[10px] border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] text-[#A3142D]">
          <AlertTriangle className="mt-0.5 h-[14px] w-[14px] shrink-0" strokeWidth={2} aria-hidden="true" />
          {error}
        </p>
      )}

      <section className={`${card} shrink-0 space-y-[13px] p-4`}>
        <h3 className="text-[13px] font-semibold text-ink">Test rules</h3>
        <div className="grid gap-[11px] sm:grid-cols-2">
          <Field label="Title" icon={Tag} htmlFor="rule-title">
            {input("title", { placeholder: "Annotation QA benchmark" })}
          </Field>
          <Field label="Description" icon={FileText} htmlFor="rule-description">
            {input("description", { placeholder: "Shown before the test starts" })}
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-[11px] sm:grid-cols-4">
          <Field label="Minutes" icon={Clock} htmlFor="rule-minutes">
            {number("minutes", 1, 240)}
          </Field>
          <Field label={typing ? "Pass score, % (optional)" : "Pass score, %"} icon={Target} htmlFor="rule-pass">
            {number("pass", 0, 100, { placeholder: typing ? "Speed and accuracy" : "70" })}
          </Field>
          <Field label="Attempts" icon={RefreshCw} htmlFor="rule-attempts">
            {number("attempts", 1, 10)}
          </Field>
          <Field label="Tab switches" icon={ShieldCheck} htmlFor="rule-switches">
            {number("switches", 1, 99, { title: "99 means no limit" })}
          </Field>
        </div>
        <div className="flex flex-wrap gap-[11px]">
          <Toggle icon={Camera} on={rules.camera} onChange={(camera) => set({ camera })}>
            Camera required
          </Toggle>
          {!typing && (
            <>
              <Toggle icon={Shuffle} on={rules.shuffleQuestions} onChange={(shuffleQuestions) => set({ shuffleQuestions })}>
                Shuffle questions
              </Toggle>
              <Toggle icon={Shuffle} on={rules.shuffleOptions} onChange={(shuffleOptions) => set({ shuffleOptions })}>
                Shuffle options
              </Toggle>
            </>
          )}
        </div>
      </section>

      {typing ? (
        <section className={`${card} shrink-0 space-y-[13px] p-4`}>
          <h3 className="text-[13px] font-semibold text-ink">Typing test</h3>
          <Field label="Passage" icon={FileText} htmlFor="rule-passage" hint={`${plural(words, "word")}. At least 20 are needed to publish.`}>
            <textarea id="rule-passage" rows={9} className="input" placeholder="The text people will type" value={rules.passage} onChange={(e) => set({ passage: e.target.value })} />
          </Field>
          <div className="grid gap-[11px] sm:grid-cols-2">
            <Field label="Target speed, words a minute" icon={Keyboard} htmlFor="rule-wpm">
              {number("wpm", 1, 250)}
            </Field>
            <Field label="Lowest accuracy, %" icon={Percent} htmlFor="rule-accuracy">
              {number("accuracy", 1, 100)}
            </Field>
          </div>
        </section>
      ) : (
        <section className={`${card} flex flex-[1_0_auto] flex-col overflow-hidden md:flex-row`}>
          <aside className="flex shrink-0 flex-col gap-[6px] border-b border-line bg-[#FBFBFD] p-[13px] md:w-[232px] md:border-b-0 md:border-r">
            <div className="flex items-center justify-between py-[7px]">
              <h3 className="text-[13px] font-semibold text-ink">Question groups</h3>
              <span className="text-[11.5px] text-muted">{total} total</span>
            </div>
            {groups.map((g, i) => {
              const on = i === at.group;
              const lacking = g.questions.length < Math.max(1, Number(g.pick_count) || 1);
              return (
                <button
                  key={g.category_id}
                  type="button"
                  aria-pressed={on}
                  title={`${g.name}: ${g.pick_count || 0} of ${g.questions.length} shown in a test`}
                  onClick={() => openGroup(i)}
                  className={`flex h-[37px] shrink-0 cursor-pointer items-center justify-between gap-2 rounded-control border px-2.5 text-[12.5px] font-semibold transition-colors ${
                    on ? "border-brand bg-brand-soft text-brand-dark" : "border-line bg-white text-ink hover:bg-surface-head"
                  }`}
                >
                  <span className="truncate">{g.name || `Group ${i + 1}`}</span>
                  <span className={`rounded-md px-2 py-px text-[11.5px] font-bold ${on ? "bg-brand text-white" : lacking ? "bg-amber-100 text-[#6B4100]" : "bg-surface-head text-ink"}`}>
                    {g.questions.length}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={addGroup}
              className="flex h-[37px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-brand bg-white text-[12.5px] font-semibold text-brand-dark hover:bg-brand-soft"
            >
              <Plus className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
              Add group
            </button>
            <div className="mt-auto space-y-[7px] pt-4">
              <div className="border-t border-line pt-[5px]" />
              <FileButton onFile={(file) => importFile(file, false)} className="border-emerald-200 bg-emerald-100 text-emerald-800 hover:bg-[#CDEBDD]">
                <FileText className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
                Import Excel
              </FileButton>
              <Button variant="outline" className="w-full" onClick={downloadTemplate}>
                <Download className="h-[14px] w-[14px] text-brand" strokeWidth={2} aria-hidden="true" />
                Download template
              </Button>
            </div>
          </aside>

          <div className="flex min-w-0 flex-1 flex-col gap-[13px] p-[18px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 leading-[1.4]">
                <h3 className="truncate text-[14.4px] font-semibold text-ink">{group.name || `Group ${at.group + 1}`}</h3>
                <p className="text-[12px] text-muted">
                  Group {at.group + 1} of {groups.length}, {plural(group.questions.length, "question")}
                  {Number(group.pick_count) !== group.questions.length && `, ${group.pick_count || 0} shown in a test`}
                </p>
              </div>
              <div className="flex gap-[7px]">
                <Button variant="outline" className="!px-3 !text-brand-dark" onClick={() => setQuestions([...group.questions, emptyQuestion()], group.questions.length)}>
                  <Plus className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
                  Add question
                </Button>
                <IconButton
                  icon={Settings2}
                  variant={settingsOpen ? "brandSoft" : "brand"}
                  label="Group settings"
                  aria-expanded={settingsOpen}
                  onClick={() => setSettingsOpen(!settingsOpen)}
                />
                {groups.length > 1 && (
                  <IconButton icon={Trash2} label="Delete group" className="!border-rose-200 !text-[#A3142D] hover:!bg-rose-50" onClick={removeGroup} />
                )}
              </div>
            </div>

            {settingsOpen && (
              <div className="grid gap-[11px] rounded-[10px] border border-line bg-surface p-[13px] sm:grid-cols-2">
                <Field label="Group name" htmlFor="group-name">
                  <input id="group-name" className="input" placeholder="Google Sheets" value={group.name} onChange={(e) => changeGroup({ name: e.target.value })} />
                </Field>
                <Field label="Questions shown in a test" htmlFor="group-pick">
                  <input id="group-pick" type="number" min={1} max={200} className="input" value={group.pick_count} onChange={(e) => changeGroup({ pick_count: e.target.value })} />
                </Field>
                <Field label="Description" htmlFor="group-description">
                  <input id="group-description" className="input" placeholder="Shown on the scorecard" value={group.description} onChange={(e) => changeGroup({ description: e.target.value })} />
                </Field>
                <Field label="Add from a spreadsheet">
                  <FileButton onFile={(file) => importFile(file, true)} className="!h-[37px] border-emerald-200 bg-emerald-100 text-emerald-800 hover:bg-[#CDEBDD]">
                    <FileText className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
                    Import into this group
                  </FileButton>
                </Field>
              </div>
            )}
            {short && (
              <p className="flex items-start gap-2 rounded-[10px] border border-[#EBC06A] bg-[#FFF8E8] px-3.5 py-2.5 text-[12.5px] text-ink">
                <AlertTriangle className="mt-0.5 h-[14px] w-[14px] shrink-0 text-[#C46A00]" strokeWidth={2} aria-hidden="true" />
                This group shows {group.pick_count || 1} in a test but has {group.questions.length}. Add questions or show fewer in Group settings.
              </p>
            )}

            {question ? (
              <>
                <div className="flex flex-wrap gap-[6px] border-b border-line pb-[13px]">
                  {group.questions.map((q, i) => (
                    <button
                      key={q.question_id}
                      type="button"
                      aria-label={`Question ${i + 1}`}
                      aria-pressed={i === index}
                      title={q.question || "No question yet"}
                      onClick={() => setAt({ group: at.group, question: i })}
                      className={`h-[30px] min-w-[37px] cursor-pointer rounded-control-sm border px-1.5 text-[12.5px] font-bold transition-colors ${
                        i === index ? "border-brand bg-brand text-white" : "border-line bg-white text-ink hover:bg-surface-head"
                      }`}
                    >
                      Q{i + 1}
                    </button>
                  ))}
                </div>
                <QuestionEditor
                  key={question.question_id}
                  question={question}
                  number={index + 1}
                  onChange={(patch) => changeGroup({ questions: group.questions.map((q, i) => (i === index ? { ...q, ...patch } : q)) })}
                  onDuplicate={duplicate}
                  onDelete={last > 0 ? () => setQuestions(group.questions.filter((_, i) => i !== index), Math.min(index, last - 1)) : undefined}
                />
                <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-[13px]">
                  <Button variant="outline" className="!px-3" disabled={index === 0} onClick={() => setAt({ group: at.group, question: index - 1 })}>
                    Previous question
                  </Button>
                  <span className="text-[12px] text-muted">
                    {index + 1} of {last + 1}
                  </span>
                  <Button variant="outline" className="!px-3" disabled={index === last} onClick={() => setAt({ group: at.group, question: index + 1 })}>
                    Next question
                    <ChevronRight className="h-[14px] w-[14px] text-brand" strokeWidth={2} aria-hidden="true" />
                  </Button>
                </div>
              </>
            ) : (
              <p className="py-8 text-center text-[12.5px] text-muted">No questions in this group yet</p>
            )}
          </div>
        </section>
      )}
    </Drawer>
  );
}
