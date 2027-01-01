// The people of today.
import { firefighter, doctor, nurse } from "./modern-care.js";
import { builder, farmer, mechanic } from "./modern-trades.js";
import { officer, clerk, rider } from "./modern-city.js";
import { chef } from "./modern-chef.js";
import { student, runner, teacher } from "./modern-campus.js";

export const CAST = [
  { id: "firefighter", name: "Firefighter", make: firefighter },
  { id: "doctor", name: "Doctor", make: doctor },
  { id: "nurse", name: "Nurse", make: nurse },
  { id: "chef", name: "Chef", make: chef },
  { id: "builder", name: "Builder", make: builder },
  { id: "farmer", name: "Farmer", make: farmer },
  { id: "mechanic", name: "Mechanic", make: mechanic },
  { id: "officer", name: "Officer", make: officer },
  { id: "clerk", name: "Office worker", make: clerk },
  { id: "rider", name: "Delivery rider", make: rider },
  { id: "student", name: "Student", make: student },
  { id: "runner", name: "Runner", make: runner },
  { id: "teacher", name: "Teacher", make: teacher },
];
