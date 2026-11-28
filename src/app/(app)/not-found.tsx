import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto mt-20 max-w-md text-center">
      <p className="text-sm font-medium text-indigo-600">404</p>
      <h2 className="mt-1 text-lg font-semibold">Record not found</h2>
      <p className="mt-1 text-sm text-zinc-500">It may have been deleted.</p>
      <Link href="/" className="mt-4 inline-block text-sm font-medium text-indigo-600 hover:underline">
        Back to overview
      </Link>
    </div>
  );
}
