import React, { useEffect, useState } from "react";
import {
  isRelativePhotoPath,
  resolvePhotoDisplaySrc,
} from "../../core/platform/photoStorage";

interface HenPhotoImageProps {
  photoUri: string | null | undefined;
  alt: string;
  className?: string;
  style?: React.CSSProperties;
  fallback?: React.ReactNode;
}

export function HenPhotoImage({
  photoUri,
  alt,
  className,
  style,
  fallback = null,
}: HenPhotoImageProps) {
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(() => {
    if (!photoUri) return null;
    return isRelativePhotoPath(photoUri) ? null : photoUri;
  });

  useEffect(() => {
    let active = true;
    if (!photoUri) {
      setResolvedSrc(null);
      return;
    }
    if (!isRelativePhotoPath(photoUri)) {
      setResolvedSrc(photoUri);
      return;
    }

    resolvePhotoDisplaySrc(photoUri)
      .then((src) => {
        if (active) setResolvedSrc(src);
      })
      .catch(() => {
        if (active) setResolvedSrc(null);
      });

    return () => {
      active = false;
    };
  }, [photoUri]);

  if (!resolvedSrc) {
    return <>{fallback}</>;
  }

  return <img src={resolvedSrc} alt={alt} className={className} style={style} />;
}
