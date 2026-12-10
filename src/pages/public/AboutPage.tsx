import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  Award,
  BadgeCheck,
  Building2,
  CalendarCheck,
  ClipboardList,
  Clock,
  HandHeart,
  Lightbulb,
  Search,
  Sparkles,
  UserRound,
  Wrench,
} from "lucide-react";
import { PublicLayout } from "../../components/site/PublicLayout";
import { Button } from "../../components/ReuseableComponents";

const WAYS = [
  { icon: Clock, label: "Give your time" },
  { icon: Wrench, label: "Share a skill" },
  { icon: HandHeart, label: "Offer a service" },
  { icon: Lightbulb, label: "Bring an idea to life" },
];

const ORGANIZATION_POINTS = [
  "Create and publish volunteer projects",
  "Receive and manage applications, and review applicants",
  "Communicate with selected volunteers",
  "Confirm attendance and track participation",
  "Rate volunteers and recognize their contributions through certificates and documented volunteer experience",
  "Share project links outside Givr to reach more potential volunteers",
];

const INDIVIDUAL_POINTS = [
  "Discover volunteering opportunities and apply to projects",
  "Contribute your time and skills",
  "Offer services and donate items",
  "Create initiatives of your own and find people willing to help bring them to life",
  "Share your initiative links to invite others to participate",
];

const JOURNEY = [
  { icon: Search, title: "Discover", text: "Find opportunities that fit you" },
  { icon: ClipboardList, title: "Apply & manage", text: "Applications in one place" },
  { icon: CalendarCheck, title: "Show up & track", text: "Attendance and contributions recorded" },
  { icon: Award, title: "Get recognized", text: "Ratings and certificates" },
];

const Eyebrow: React.FC<{ children: ReactNode }> = ({ children }) => (
  <p className="text-sm font-semibold uppercase tracking-wider text-[#1877F2]">{children}</p>
);

const Checklist: React.FC<{ items: string[] }> = ({ items }) => (
  <ul className="mt-6 space-y-3">
    {items.map((item) => (
      <li key={item} className="flex gap-3 text-gray-700">
        <BadgeCheck size={20} className="mt-0.5 shrink-0 text-[#1877F2]" aria-hidden="true" />
        <span>{item}</span>
      </li>
    ))}
  </ul>
);

export default function AboutPage() {
  const navigate = useNavigate();
  const toIndividualSignUp = () => navigate("/signup/volunteer");
  const toOrganizationSignUp = () => navigate("/signup/organization");

  return (
    <PublicLayout title="About Givr">
      {/* Belief */}
      <section className="bg-[#F7FAFC]">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[1.15fr_1fr] lg:px-8">
          <div>
            <Eyebrow>About Givr</Eyebrow>
            <h1 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight text-gray-900 sm:text-5xl md:text-6xl">
              We believe everyone has <span className="text-[#1A73E8]">something to contribute.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-gray-600">
              Sometimes, all it takes to make a difference is someone willing to give their time, share a skill, offer a service or help
              bring an idea to life. But finding the right volunteering opportunities, connecting with the right people and organizing the
              work isn't always easy.
            </p>
          </div>

          <ul className="grid grid-cols-2 gap-4" aria-label="Ways to contribute">
            {WAYS.map(({ icon: Icon, label }, index) => (
              <li
                key={label}
                className={`rounded-2xl border border-gray-100 bg-white p-6 shadow-md ${index % 2 === 1 ? "sm:translate-y-6" : ""}`}
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#DAF0FF] text-[#1877F2]">
                  <Icon size={24} aria-hidden="true" />
                </span>
                <p className="mt-4 font-semibold text-gray-900">{label}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* What Givr is */}
      <section className="bg-white py-16 md:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
            <div>
              <Eyebrow>What we do</Eyebrow>
              <h2 className="mt-3 text-3xl font-extrabold text-gray-900 md:text-4xl">
                A volunteering platform in Nigeria, for <span className="text-[#1877F2]">everyone who wants to help</span>
              </h2>
            </div>
            <p className="text-lg leading-relaxed text-gray-600">
              Givr is a volunteering platform in Nigeria that connects people who want to contribute with organizations and individuals who
              need their help. Could be that you're looking for volunteer opportunities, trying to find people to support a community project
              or hoping to start an initiative of your own, Givr gives you the tools to make it happen.
            </p>
          </div>

          <div className="mt-14 grid gap-6 lg:grid-cols-2">
            <article className="flex flex-col rounded-2xl border border-gray-100 bg-white p-7 shadow-md sm:p-9">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#DAF0FF] text-[#1877F2]">
                <Building2 size={24} aria-hidden="true" />
              </span>
              <h3 className="mt-5 text-2xl font-bold text-gray-900">For organizations</h3>
              <p className="mt-2 text-gray-600">Run volunteer projects from first post to final certificate.</p>
              <Checklist items={ORGANIZATION_POINTS} />
              <div className="mt-auto pt-8">
                <Button variant="secondary" className="text-base" onClick={toOrganizationSignUp}>Post a project</Button>
              </div>
            </article>

            <article className="flex flex-col rounded-2xl border border-gray-100 bg-white p-7 shadow-md sm:p-9">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-green-50 text-green-600">
                <UserRound size={24} aria-hidden="true" />
              </span>
              <h3 className="mt-5 text-2xl font-bold text-gray-900">For individuals</h3>
              <p className="mt-2 text-gray-600">Find your way to contribute, or start something of your own.</p>
              <Checklist items={INDIVIDUAL_POINTS} />
              <div className="mt-auto pt-8">
                <Button variant="primary" className="text-base" onClick={toIndividualSignUp}>Sign up as an individual</Button>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Journey */}
      <section className="bg-[#F7FAFC] py-16 md:py-24">
        <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
          <Eyebrow>From start to finish</Eyebrow>
          <p className="mx-auto mt-4 max-w-3xl text-xl leading-relaxed text-gray-700 md:text-2xl">
            From discovering opportunities and managing applications to confirming attendance, tracking volunteer contributions and
            recognizing participation, Givr helps make volunteering{" "}
            <span className="font-semibold text-gray-900">easier to organize, manage and recognize.</span>
          </p>

          <ol className="mt-12 grid gap-6 text-left sm:grid-cols-2 lg:grid-cols-4">
            {JOURNEY.map(({ icon: Icon, title, text }, index) => (
              <li key={title} className="relative rounded-2xl border border-gray-100 bg-white p-6 shadow-md">
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#DAF0FF] text-[#1877F2]">
                    <Icon size={22} aria-hidden="true" />
                  </span>
                  <span className="text-3xl font-extrabold text-gray-200" aria-hidden="true">0{index + 1}</span>
                </div>
                <h3 className="mt-5 font-bold text-gray-900">{title}</h3>
                <p className="mt-1 text-sm text-gray-600">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Mission */}
      <section className="bg-white py-16 md:py-24">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <Sparkles size={32} className="mx-auto text-[#1877F2]" aria-hidden="true" />
          <p className="mt-6 text-2xl font-bold leading-snug text-gray-900 md:text-4xl md:leading-tight">
            We want to make volunteering more accessible and ensure that every contribution, big or small, is{" "}
            <span className="text-[#1877F2]">seen, valued and recognized.</span>
          </p>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-gray-600">
            Because making a difference shouldn't depend on having an organization, a large network or all the resources you need from the
            start.
          </p>
        </div>
      </section>

      {/* Call to action */}
      <section className="bg-[#1C212A] py-16 text-center md:py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-extrabold text-white md:text-5xl">You just need a reason to start.</h2>
          <p className="mt-4 text-lg text-gray-300 md:text-xl">We'll help you find a way to contribute.</p>
          <div className="mt-10 flex flex-col justify-center gap-4 sm:flex-row">
            <Button variant="primary" className="text-base shadow-lg" onClick={toIndividualSignUp}>Sign up as an individual</Button>
            <Button variant="secondary" className="text-base shadow-lg" onClick={toOrganizationSignUp}>Post a project</Button>
          </div>
          <div className="mt-10 inline-flex items-center gap-2 text-lg font-semibold text-white">
            That's Givr. <span aria-hidden="true">💙</span>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
