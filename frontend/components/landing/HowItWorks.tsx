export default function HowItWorks() {
  return (
    <section id="how-it-works" className="mx-auto max-w-7xl px-6 py-24">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            How It Works
          </h2>
          <p className="mt-4 text-slate-600">
            From documents to intelligent answers in three steps.
          </p>
        </div>

        <div className="mt-16 grid gap-10 md:grid-cols-3">
          {[
            {
              step: "01",
              title: "Upload Documents",
              description:
                "Add your knowledge documents to the platform.",
            },
            {
              step: "02",
              title: "Retrieve Context",
              description:
                "Hybrid search finds relevant information from your documents.",
            },
            {
              step: "03",
              title: "Generate Answers",
              description:
                "AI uses the retrieved context to answer your questions.",
            },
          ].map((item) => (
            <div key={item.step} className="text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-indigo-600 text-lg font-bold text-white">
                {item.step}
              </div>
              <h3 className="mt-6 text-xl font-semibold">{item.title}</h3>
              <p className="mx-auto mt-3 max-w-xs leading-7 text-slate-600">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </section>
  );
}
