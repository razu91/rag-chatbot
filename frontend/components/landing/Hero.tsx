export default function Hero() {
    return (
      <section className="mx-auto max-w-7xl px-6 py-24 text-center sm:py-32">
        <div className="mx-auto mb-6 inline-flex rounded-full border border-indigo-100 bg-indigo-50 px-4 py-2 text-sm font-medium text-indigo-700">
          Intelligent Document-Based AI
        </div>

        <h1 className="mx-auto max-w-4xl text-4xl font-bold tracking-tight sm:text-6xl">
          Turn Your Documents Into
          <span className="text-indigo-600"> Intelligent Answers</span>
        </h1>

        <p className="mx-auto mt-7 max-w-2xl text-lg leading-8 text-slate-600">
          Upload your documents, ask questions in natural language,
          and get accurate AI-powered answers grounded in your own knowledge.
        </p>

        <div className="mt-10 flex flex-col justify-center gap-4 sm:flex-row">
          <a
            href="/register"
            className="rounded-lg bg-indigo-600 px-7 py-3.5 font-semibold text-white transition hover:bg-indigo-700"
          >
            Start Building →
          </a>
          <a
            href="#how-it-works"
            className="rounded-lg border border-slate-300 px-7 py-3.5 font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Explore How It Works
          </a>
        </div>
      </section>

    );
}
