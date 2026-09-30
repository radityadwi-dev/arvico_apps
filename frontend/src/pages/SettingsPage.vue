<template>
  <q-page class="page-wrap"
    ><div class="page-heading">
      <div>
        <div class="eyebrow">WORKSPACE</div>
        <h1>Settings</h1>
        <p>Configure your inventory workspace.</p>
      </div>
    </div>
    <q-card flat bordered class="panel"
      ><q-card-section
        ><h2>Workspace preferences</h2>
        <q-input
          outlined
          label="Workspace name"
          model-value="Arvico Inventory"
          class="q-mt-lg" /><q-toggle
          label="Notify me when stock is low"
          :model-value="true"
          class="q-mt-md" /></q-card-section></q-card
  ></q-page>
</template>
