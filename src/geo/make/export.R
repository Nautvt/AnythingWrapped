# Makes world.ts again. Only needed for a finer map or new borders. Needs R with the package rnaturalearthdata, and Python.
#   Rscript export.R world.tsv
#   python3 build.py world.tsv world.json 0.03      (the last number is how coarse: 0.03 degrees is about 3 km)
#   python3 pack.py world.json ../world.ts
e <- new.env(); invisible(lazyLoad(file.path(find.package("rnaturalearthdata"), "data", "Rdata"), envir=e))
args <- commandArgs(trailingOnly=TRUE)
out <- file(args[1], "wb")
g <- function(v) { v <- as.character(v); v[is.na(v)] <- ""; gsub("[\t\n]", " ", enc2utf8(v)) }
dump <- function(o, keep, code) {
  geom <- o[["geometry"]]
  for (i in which(keep)) {
    f <- function(n) if (n %in% names(o)) g(o[[n]][i]) else ""
    writeLines(paste(c("F", code(i), f("iso_a2_eh"), f("iso_a3_eh"), f("adm0_a3"), f("admin"), f("name"), f("name_long"), f("name_en"), f("name_nl"), f("name_de"), f("name_fr"), f("name_es"), f("continent"), f("label_x"), f("label_y"), f("geounit")), collapse="\t"), out, useBytes=TRUE)
    for (poly in geom[[i]]) for (k in seq_along(poly)) {
      m <- poly[[k]]
      writeLines(paste0("R\t", k, "\t", paste(sprintf("%.6f,%.6f", m[,1], m[,2]), collapse=" ")), out, useBytes=TRUE)
    }
  }
}
c5 <- get("countries50", e); mu <- get("map_units50", e)
split <- c("FRA","NLD","NOR","PRT","GBR")
dump(c5, !(c5[["adm0_a3"]] %in% split), function(i) g(c5[["adm0_a3"]][i]))
dump(mu, mu[["adm0_a3"]] %in% split, function(i) g(mu[["gu_a3"]][i]))
close(out)
