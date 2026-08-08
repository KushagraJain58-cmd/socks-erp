import React from "react";

const Tooltip = ({ feature }) => {
  const { id } = feature.properties;
  // console.log(feature.properties);
  return (
    <div id={`tooltip-${id}`}>
      <strong>Source Layer:</strong> {feature.layer.id}
      <br />
      <strong>Name:</strong> {feature.properties.pc_name}
      <br/>
      <strong>State:</strong> {feature.properties.st_name}
    </div>
  );
};

export default Tooltip;
