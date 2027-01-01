//! Comet Crusher: a heavy figure in, a light one out. One module for each job.
pub mod assemble;
pub mod atlas;
pub mod bake;
pub mod bvh;
pub mod check;
pub mod clean;
pub mod crush;
pub mod draw;
pub mod faults;
pub mod figure;
pub mod fill;
pub mod fingers;
pub mod gap;
pub mod glb;
pub mod join;
pub mod hold;
pub mod judge;
pub mod lash;
pub mod lay;
pub mod mend;
pub mod pack;
pub mod paint;
pub mod parts;
pub mod picture;
pub mod pose;
pub mod regions;
pub mod relief;
pub mod report;
pub mod seen;
pub mod spend;
pub mod split;
pub mod thin;
pub mod wrap;

/// An error is one plain sentence for the person.
pub type Res<T> = Result<T, String>;
