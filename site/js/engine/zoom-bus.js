/* Decouples the 3D models from the viewer controls: a model announces a zoom change, the controls refresh their buttons.
   One bus per viewer, so two viewers (or a page shown again) never talk to each other. */
export const zoomBus = () => {
  let listener = () => {};
  return {
    emit: () => listener(),
    listen: (fn) => {
      listener = fn;
    },
  };
};
