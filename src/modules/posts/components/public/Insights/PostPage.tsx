"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type Variants,
} from "framer-motion";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Search,
  Ship,
} from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";
import { categoryService } from "@/modules/categories/services/categoryService";
import {
  postService,
  type CategoryResponse,
  type Post,
  type PostsPage,
} from "@/modules/posts/services/postService";

const PAGE_SIZE = 9;

function dateLabel(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-US", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

function authorName(post: Post) {
  return post.authorName?.trim() || post.author?.fullName?.trim() || "Seatrans";
}

function authorInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

function PostByline({ post }: { post: Post }) {
  const name = authorName(post);
  const date = post.publishedAt || post.createdAt;

  return (
    <div className="flex min-w-0 items-center gap-3">
      <span
        aria-hidden="true"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e8f0f9] text-xs font-bold text-[#20518e]"
      >
        {authorInitials(name)}
      </span>
      <div className="min-w-0 text-sm leading-5">
        <p className="truncate font-semibold text-foreground">{name}</p>
        {date && (
          <time dateTime={date} className="text-muted-foreground">
            {dateLabel(date)}
          </time>
        )}
      </div>
    </div>
  );
}

const slideVariants: Variants = {
  enter: (direction: number) => ({ x: direction * 100 + "%", opacity: 0 }),
  active: { x: "0%", opacity: 1, zIndex: 1 },
  exit: (direction: number) => ({
    x: direction * -100 + "%",
    opacity: 0,
    zIndex: 0,
  }),
};

const cardVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

const contentVariants: Variants = {
  hidden: {},
  visible: { transition: { delayChildren: 0.05, staggerChildren: 0.07 } },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: "easeOut" } },
};

const carouselButtonClass =
  "pointer-events-auto h-11 w-11 rounded-full bg-black/65 text-white hover:bg-black/85 hover:text-white focus-visible:ring-white focus-visible:ring-offset-black";

function PostVisual({
  post,
  featured,
  reduceMotion,
}: {
  post: Post;
  featured: boolean;
  reduceMotion: boolean;
}) {
  const images = [
    ...new Set(
      [post.thumbnailUrl, ...(post.images ?? []).map((image) => image.url)]
        .map((url) => url?.trim())
        .filter((url): url is string => Boolean(url)),
    ),
  ];
  const [slide, setSlide] = useState({ index: 0, direction: 1 });
  const index = slide.index % Math.max(images.length, 1);
  const image = images[index];
  const optimizeImage =
    image?.startsWith("https://res.cloudinary.com/") ||
    (image?.startsWith("/") && !image.startsWith("//"));
  const direction = reduceMotion ? 0 : slide.direction;
  const categories = post.categories?.length
    ? post.categories
    : [{ id: "insight", name: "Insight" }];

  const step = (direction: number) => {
    setSlide(({ index }) => ({
      index:
        ((index % images.length) + direction + images.length) % images.length,
      direction,
    }));
  };

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-t-2xl bg-secondary",
        featured
          ? "h-64 sm:h-80 md:h-full md:min-h-[360px] md:rounded-l-2xl md:rounded-tr-none"
          : "h-64",
      )}
    >
      {image ? (
        <AnimatePresence initial={false} custom={direction}>
          <motion.div
            key={image}
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="active"
            exit="exit"
            transition={
              reduceMotion
                ? { duration: 0 }
                : {
                    x: { type: "spring", stiffness: 300, damping: 30 },
                    opacity: { duration: 0.2 },
                  }
            }
            className="absolute inset-0"
          >
            <Image
              src={image}
              alt=""
              fill
              priority={featured && index === 0}
              unoptimized={!optimizeImage}
              sizes={
                featured
                  ? "(min-width: 768px) 50vw, 100vw"
                  : "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
              }
              className="object-cover"
            />
          </motion.div>
        </AnimatePresence>
      ) : (
        <div
          className="absolute inset-0 flex items-end justify-between bg-secondary p-5 text-primary"
          aria-hidden="true"
        >
          <span className="text-sm font-semibold">Seatrans</span>
          <Ship className="h-12 w-12 opacity-50" strokeWidth={1.2} />
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-wrap gap-1.5">
          {categories.map((category) => (
            <Badge
              key={category.id}
              variant="secondary"
              className="rounded-full bg-card/95 py-1 text-card-foreground"
            >
              {category.name}
            </Badge>
          ))}
        </div>
        {post.readingTime && (
          <Badge
            variant="secondary"
            className="shrink-0 gap-1.5 rounded-full bg-card/95 py-1 text-card-foreground"
          >
            <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
            {post.readingTime} min read
          </Badge>
        )}
      </div>

      {images.length > 1 && (
        <div
          role="group"
          aria-label="Article images"
          className="pointer-events-none absolute inset-0 z-20"
        >
          <div className="absolute inset-x-2 top-1/2 flex -translate-y-1/2 justify-between transition-opacity motion-reduce:transition-none [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/card:opacity-100 [@media(hover:hover)]:group-focus-within/card:opacity-100">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={carouselButtonClass}
              aria-label="Previous image"
              onClick={() => step(-1)}
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={carouselButtonClass}
              aria-label="Next image"
              onClick={() => step(1)}
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </Button>
          </div>
          <span aria-live="polite" className="sr-only">
            Image {index + 1} of {images.length}
          </span>
          {images.length <= 8 ? (
            <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 rounded-full bg-black/65 px-1">
              {images.map((url, target) => (
                <button
                  key={url}
                  type="button"
                  className="pointer-events-auto grid h-7 w-6 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  aria-label={`Go to image ${target + 1}`}
                  aria-current={index === target ? "true" : undefined}
                  onClick={() =>
                    target !== index &&
                    setSlide({
                      index: target,
                      direction: Math.sign(target - index),
                    })
                  }
                >
                  <span
                    className={cn(
                      "block h-1.5 rounded-full motion-safe:transition-[width,background-color]",
                      index === target ? "w-4 bg-white" : "w-1.5 bg-white/60",
                    )}
                  />
                </button>
              ))}
            </div>
          ) : (
            <span
              className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/65 px-3 py-1 text-xs text-white"
              aria-hidden="true"
            >
              {index + 1} / {images.length}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function PostCard({
  post,
  featured = false,
}: {
  post: Post;
  featured?: boolean;
}) {
  const reduceMotion = Boolean(useReducedMotion());
  const Heading = featured ? motion.h2 : motion.h3;

  return (
    <motion.article
      initial={reduceMotion ? false : "hidden"}
      animate={reduceMotion ? "visible" : undefined}
      whileInView={reduceMotion ? undefined : "visible"}
      viewport={{ once: true, amount: 0.25 }}
      variants={reduceMotion ? undefined : cardVariants}
      whileHover={reduceMotion ? undefined : { scale: 1.03 }}
      transition={{
        duration: 0.4,
        ease: "easeOut",
        scale: { type: "spring", stiffness: 300, damping: 20 },
      }}
      className={cn(
        "group/card relative min-w-0 rounded-2xl border border-border bg-card text-card-foreground shadow-sm transition-shadow hover:shadow-lg focus-within:shadow-lg motion-reduce:transition-none",
        featured ? "grid md:grid-cols-2" : "flex flex-col",
      )}
    >
      <PostVisual post={post} featured={featured} reduceMotion={reduceMotion} />
      <motion.div
        variants={reduceMotion ? undefined : contentVariants}
        className={cn(
          "flex min-w-0 flex-1 flex-col",
          featured ? "justify-center p-6 sm:p-8 lg:p-10" : "p-5 sm:p-6",
        )}
      >
        <Heading
          variants={reduceMotion ? undefined : itemVariants}
          className={cn(
            "font-bold tracking-[-0.02em] group-hover/card:text-primary group-focus-within/card:text-primary",
            featured
              ? "text-2xl leading-tight sm:text-3xl lg:text-4xl"
              : "text-xl leading-snug",
          )}
        >
          {post.title}
        </Heading>
        {post.summary && (
          <motion.p
            variants={reduceMotion ? undefined : itemVariants}
            className={cn(
              "line-clamp-3 text-muted-foreground",
              featured ? "mt-4 leading-7" : "mt-3 text-sm leading-6",
            )}
          >
            {post.summary}
          </motion.p>
        )}
        <motion.div
          variants={reduceMotion ? undefined : itemVariants}
          className={cn(
            "flex flex-wrap items-center justify-between gap-x-3 gap-y-4",
            featured ? "mt-7" : "mt-auto pt-6",
          )}
        >
          <PostByline post={post} />
          <Button
            asChild
            size="sm"
            className="gap-2 after:absolute after:inset-0 after:z-[5] after:rounded-2xl focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:after:ring-2 focus-visible:after:ring-primary focus-visible:after:ring-offset-2"
          >
            <Link
              href={`/insights/${post.id}`}
              aria-label={`Read article: ${post.title}`}
            >
              Read article
              <ArrowRight
                className="h-4 w-4 motion-safe:transition-transform motion-safe:group-hover/card:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </Button>
        </motion.div>
      </motion.div>
    </motion.article>
  );
}

export function PostsPage({
  initialCategory = "",
}: {
  initialCategory?: string;
}) {
  const [featured, setFeatured] = useState<Post | null>(null);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [categoryError, setCategoryError] = useState(false);
  const [category, setCategory] = useState(initialCategory);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(0);
  const [response, setResponse] = useState<{
    key: string;
    results: PostsPage | null;
    error: boolean;
  } | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const requestKey = JSON.stringify([
    page,
    category,
    debouncedSearch,
    retryKey,
  ]);
  const loading = response?.key !== requestKey;
  const results = loading ? null : response.results;
  const error = loading ? false : response.error;

  useEffect(() => {
    let active = true;
    void Promise.allSettled([
      postService.getLatestPosts(1),
      categoryService.getAllCategories(),
    ]).then(([latest, list]) => {
      if (!active) return;
      if (latest.status === "fulfilled") setFeatured(latest.value[0] ?? null);
      if (list.status === "fulfilled") {
        setCategories(list.value);
        setCategoryError(false);
      } else setCategoryError(true);
    });
    const onPopState = () =>
      setCategory(
        new URLSearchParams(window.location.search).get("category") ?? "",
      );
    window.addEventListener("popstate", onPopState);
    return () => {
      active = false;
      window.removeEventListener("popstate", onPopState);
    };
  }, [retryKey]);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedSearch(search.trim()),
      300,
    );
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    postService
      .getPublishedPostsPage(
        { page, size: PAGE_SIZE, category, q: debouncedSearch },
        controller.signal,
      )
      .then((results) => {
        if (!controller.signal.aborted)
          setResponse({ key: requestKey, results, error: false });
      })
      .catch((cause) => {
        if (!controller.signal.aborted && cause?.name !== "AbortError")
          setResponse({ key: requestKey, results: null, error: true });
      });
    return () => controller.abort();
  }, [page, category, debouncedSearch, retryKey, requestKey]);

  const lead =
    !category && !debouncedSearch && page === 0
      ? (featured ?? results?.content[0] ?? null)
      : null;
  const posts = (results?.content ?? []).filter((post) => post.id !== lead?.id);
  const changeCategory = (slug: string) => {
    const url = new URL(window.location.href);
    if (slug) url.searchParams.set("category", slug);
    else url.searchParams.delete("category");
    window.history.pushState(null, "", url);
    setCategory(slug);
    setPage(0);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="container pt-12 md:pt-20">
        <header className="mb-10 max-w-3xl md:mb-12">
          <h1 className="text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">
            Insights from Seatrans
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
            News and perspectives from our work in maritime logistics.
          </p>
        </header>

        {lead && (
          <section className="mb-14 md:mb-16" aria-label="Latest story">
            <PostCard key={lead.id} post={lead} featured />
          </section>
        )}

        <section className="pb-20 md:pb-28" aria-labelledby="all-insights">
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <h2
                id="all-insights"
                className="text-2xl font-semibold tracking-[-0.02em] sm:text-3xl"
              >
                All insights
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Explore our latest published articles.
              </p>
            </div>
            <label className="relative block w-full md:w-80">
              <span className="sr-only">Search articles</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(0);
                }}
                placeholder="Search articles"
                className="w-full rounded-lg border border-border bg-card py-2.5 pl-10 pr-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </label>
          </div>
          <div
            className="flex flex-wrap gap-2 pb-8 pt-6"
            aria-label="Filter by category"
          >
            <button
              type="button"
              onClick={() => changeCategory("")}
              aria-pressed={!category}
              className={`shrink-0 rounded-md border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${!category ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:border-primary hover:text-foreground"}`}
            >
              All
            </button>
            {categories.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => changeCategory(item.slug)}
                aria-pressed={category === item.slug}
                className={`shrink-0 rounded-md border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${category === item.slug ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:border-primary hover:text-foreground"}`}
              >
                {item.name}
              </button>
            ))}
          </div>
          {categoryError && (
            <p className="pb-4 text-sm text-muted-foreground">
              Categories are unavailable.{" "}
              <button
                type="button"
                className="font-medium text-primary underline"
                onClick={() => setRetryKey((value) => value + 1)}
              >
                Retry
              </button>
            </p>
          )}
          {loading ? (
            <div
              className="grid gap-8 pt-4 sm:grid-cols-2 lg:grid-cols-3"
              aria-label="Loading articles"
            >
              {Array.from({ length: 6 }, (_, index) => (
                <div key={index} className="animate-pulse">
                  <div className="h-64 rounded-t-2xl bg-muted" />
                  <div className="mt-5 h-4 w-24 bg-muted" />
                  <div className="mt-3 h-6 w-4/5 bg-muted" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="py-16 text-center">
              <p>Articles could not be loaded.</p>
              <button
                type="button"
                className="mt-4 text-primary underline"
                onClick={() => setRetryKey((value) => value + 1)}
              >
                Try again
              </button>
            </div>
          ) : posts.length ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {posts.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
          ) : (
            <div className="py-16 text-center">
              <h3 className="text-xl font-semibold">
                {lead &&
                !category &&
                !debouncedSearch &&
                (results?.totalElements ?? 0) === 1
                  ? "More stories coming soon"
                  : "No articles found"}
              </h3>
              <p className="mt-2 text-muted-foreground">
                {lead &&
                !category &&
                !debouncedSearch &&
                (results?.totalElements ?? 0) === 1
                  ? "Explore the latest story above."
                  : "Try another category or search term."}
              </p>
            </div>
          )}
          {(results?.totalPages ?? 0) > 1 && (
            <nav
              aria-label="Article pages"
              className="mt-12 flex items-center justify-center gap-4"
            >
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage(page - 1)}
                className="rounded-md border px-4 py-2 text-sm disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-sm text-muted-foreground">
                Page {page + 1} of {results?.totalPages}
              </span>
              <button
                type="button"
                disabled={!results?.hasNext}
                onClick={() => setPage(page + 1)}
                className="rounded-md border px-4 py-2 text-sm disabled:opacity-40"
              >
                Next
              </button>
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}
