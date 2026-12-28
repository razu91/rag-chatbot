export default function Navbar() {
  return (
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
        <div className="text-xl font-bold tracking-tight">
          RAG<span className="text-indigo-600">Chatbot</span>
        </div>

        <div className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
          <a href="#features" className="hover:text-indigo-600">
            Features
          </a>
          <a href="#how-it-works" className="hover:text-indigo-600">
            How it works
          </a>
        </div>

        <div className="flex items-center gap-4">
          <a
            href="/login"
            className="hidden text-sm font-medium text-slate-700 hover:text-indigo-600 sm:block"
          >
            Login
          </a>
          <a
            href="/register"
            className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            Get Started
          </a>
        </div>
      </nav>
  );
}
