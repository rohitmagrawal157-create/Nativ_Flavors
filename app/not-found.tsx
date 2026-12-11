export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-milk px-6 text-center font-sans text-ink">
      <h1 className="font-serif text-4xl text-forest">Page not found</h1>
      <a href="/" className="inline-flex min-h-11 items-center rounded-xl bg-forest px-5 font-medium text-milk">
        Back to home
      </a>
    </main>
  )
}
