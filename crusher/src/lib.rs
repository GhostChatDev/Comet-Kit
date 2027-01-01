//! Comet Crusher: a heavy figure in, a light one out. One module for each job.
pub mod bake;
pub mod bvh;
pub mod check;
pub mod clean;
pub mod crush;
pub mod draw;
pub mod figure;
pub mod fill;
pub mod glb;
pub mod join;
pub mod lay;
pub mod pack;
pub mod paint;
pub mod parts;
pub mod picture;
pub mod pose;
pub mod report;
pub mod thin;
pub mod wrap;

/// An error is one plain sentence for the person.
pub type Res<T> = Result<T, String>;
