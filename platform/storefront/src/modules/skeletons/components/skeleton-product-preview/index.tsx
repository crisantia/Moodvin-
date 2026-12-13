const SkeletonProductPreview = () => {
  return (
    <div className="flex animate-pulse flex-col gap-2">
      <div className="aspect-[4/5] w-full bg-brand-mist" />
      <div className="h-3 w-3/4 bg-brand-mist" />
      <div className="h-3 w-1/3 bg-brand-mist" />
    </div>
  )
}

export default SkeletonProductPreview
