const WIDTH = {
  wide: "max-w-[1600px]", // home / listing / product / footer
  narrow: "max-w-[1200px]", // cart / checkout
  full: "", // header: spans the whole screen
};

/** Page container: centered, padding 16 / 24 (md) / 40 (xl) / 56 (2xl). */
export default function Container({ as: Tag = "div", size = "wide", className = "", children, ...rest }) {
  return (
    <Tag className={`mx-auto w-full px-4 md:px-6 xl:px-10 2xl:px-14 ${WIDTH[size] ?? WIDTH.wide} ${className}`} {...rest}>
      {children}
    </Tag>
  );
}
