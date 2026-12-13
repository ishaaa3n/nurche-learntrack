import Brusha from "../components/ui/brusha-illustration-studio-hero";

const platformFeatures = [
  {
    label: "01 / LEARN",
    title: "Workshops and modules",
    description:
      "Give teachers a clear view of assigned workshops and the learning available to support their classrooms.",
  },
  {
    label: "02 / RECOGNIZE",
    title: "Certifications",
    description:
      "Keep completed training and earned certifications connected to each teacher's development journey.",
  },
  {
    label: "03 / GROW",
    title: "Goals into practice",
    description:
      "Help teachers turn learning goals into practical next steps they can bring to the classroom.",
  },
];

export function LandingPage() {
  return (
    <main className="nurche-landing">
      <Brusha
        brand="Nurche"
        logo={{ src: "/images/logo.png", alt: "Nurche", width: 600, height: 505 }}
        className="nurche-landing-art"
        girl={{
          src: "/images/teacher-illustration.webp",
          hoverSrc: "/images/teacher-illustration-hover.webp",
          alt: "",
          width: 640,
          height: 721,
        }}
        navLinks={[
          { label: "How it works", href: "#how-it-works" },
          { label: "For schools", href: "#for-schools" },
          { label: "Our approach", href: "#our-approach" },
        ]}
        copy={{
          headline: ["Growing great", "teachers"],
          description: [
            "Track workshops, certifications and goals for every teacher,",
            "see progress across your whole school,",
            "and turn each lesson into classroom practice.",
          ],
          navCta: { label: "Sign in", href: "/login" },
          primaryCta: { label: "Explore teacher learning", href: "#our-approach" },
          secondaryCta: { label: "For school leaders", href: "#for-schools" },
        }}
      />

      <section className="nurche-learning" id="how-it-works">
        <div className="nurche-learning-heading">
          <p className="nurche-kicker">Clear progress, supportive growth</p>
          <h2>One place to support every teacher's next step.</h2>
          <p>
            See learning move from a workshop to a classroom goal, with a progress view that helps school teams
            support teachers along the way.
          </p>
        </div>

        <div className="nurche-stats" aria-label="What Nurche helps schools track">
          <div><strong>Every teacher</strong><span>individual learning progress</span></div>
          <div><strong>Training hours</strong><span>workshops and certifications</span></div>
          <div><strong>School goals</strong><span>shared growth across the team</span></div>
        </div>

        <div className="nurche-features" id="our-approach">
          {platformFeatures.map((feature) => (
            <article className="nurche-feature" key={feature.label}>
              <span className="nurche-feature-label">{feature.label}</span>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
            </article>
          ))}
        </div>

        <aside className="nurche-final-cta" id="for-schools">
          <div>
            <p className="nurche-kicker">For teachers and school leaders</p>
            <h2>Make room for every teacher to grow.</h2>
            <p>Bring learning, goals, and progress together in your Nurche workspace.</p>
          </div>
          <a href="/login" className="nurche-school-link">
            Sign in to Nurche <span aria-hidden="true">→</span>
          </a>
        </aside>
      </section>

      <footer className="nurche-landing-footer">
        <span>Nurche</span>
        <span>Supporting the people who help children thrive.</span>
        <a href="/login">Sign in to your workspace</a>
      </footer>
    </main>
  );
}
